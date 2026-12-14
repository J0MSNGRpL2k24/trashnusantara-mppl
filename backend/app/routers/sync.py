from datetime import date, datetime, timezone
import uuid
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import PickupSchedule, User, WasteBatch, WasteSource
from app.schemas import SyncPushRequest
from app.security import get_current_user

router = APIRouter(prefix="/api/v1/sync", tags=["Offline-First Sync Queue"])


@router.post("/push")
def push_offline_queue(
    req: SyncPushRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    results = []
    for item in req.items:
        if item.entity_type == "BATCH_CREATE":
            existing = db.query(WasteBatch).filter(WasteBatch.client_sync_uuid == item.client_sync_uuid).first()
            if existing:
                results.append(
                    {
                        "client_sync_uuid": item.client_sync_uuid,
                        "status": "DEDUPLICATED",
                        "batch_code": existing.batch_code,
                    }
                )
                continue

            p = item.payload
            src = db.query(WasteSource).filter(WasteSource.source_id == p.get("source_id")).first()
            if not src:
                results.append({"client_sync_uuid": item.client_sync_uuid, "status": "ERROR", "reason": "Source KK tidak ditemukan"})
                continue

            active_sch = (
                db.query(PickupSchedule)
                .filter(PickupSchedule.desa_code == src.desa_code, PickupSchedule.scheduled_date == date.today())
                .first()
            )
            clean_desa = src.desa_code.replace("-", "")
            batch_code = f"BATCH-{clean_desa}-{uuid.uuid4().hex[:6].upper()}"
            new_b = WasteBatch(
                batch_id=str(uuid.uuid4()),
                batch_code=batch_code,
                source_id=src.source_id,
                category_id=p["category_id"],
                schedule_id=active_sch.schedule_id if active_sch else None,
                source_weight_kg=float(p["source_weight_kg"]),
                status="TERDAFTAR_SUMBER",
                client_sync_uuid=item.client_sync_uuid,
                created_by=current_user.user_id,
                created_at=datetime.now(timezone.utc),
            )
            db.add(new_b)
            db.flush()
            results.append(
                {
                    "client_sync_uuid": item.client_sync_uuid,
                    "status": "SYNCED",
                    "batch_code": batch_code,
                }
            )
        else:
            results.append({"client_sync_uuid": item.client_sync_uuid, "status": "IGNORED_UNSUPPORTED"})

    db.commit()
    return {"status": "success", "processed": len(results), "results": results}
