from datetime import date, datetime, timezone
from typing import Optional
import json
import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import AuditLog, IncentiveLedger, MaterialCategory, MaterialTransaction, PickupSchedule, User, WasteBatch, WasteSource, WeighingLog
from app.schemas import BatchCreate
from app.security import get_current_user, require_roles

router = APIRouter(prefix="/api/v1/batches", tags=["Waste Batches & Traceability"])

def _serialize_batch(db: Session, b: WasteBatch) -> dict:
    src = db.query(WasteSource).filter(WasteSource.source_id == b.source_id).first()
    cat = db.query(MaterialCategory).filter(MaterialCategory.category_id == b.category_id).first()
    sch = db.query(PickupSchedule).filter(PickupSchedule.schedule_id == b.schedule_id).first() if b.schedule_id else None
    wgh = db.query(WeighingLog).filter(WeighingLog.batch_id == b.batch_id).first()
    trx = db.query(MaterialTransaction).filter(MaterialTransaction.batch_id == b.batch_id).first()
    ldg = db.query(IncentiveLedger).filter(IncentiveLedger.batch_id == b.batch_id).first()
    return {
        "batch_id": b.batch_id,
        "batch_code": b.batch_code,
        "desa_code": src.desa_code if src else None,
        "kk_number": src.kk_number if src else None,
        "head_of_family": src.head_of_family if src else None,
        "category_id": b.category_id,
        "category_name": cat.category_name if cat else None,
        "source_weight_kg": b.source_weight_kg,
        "verified_net_weight_kg": b.verified_net_weight_kg,
        "grade_code": b.grade_code,
        "status": b.status,
        "schedule_id": b.schedule_id,
        "vehicle_plate": sch.vehicle_plate if sch else None,
        "client_sync_uuid": b.client_sync_uuid,
        "timeline": {
            "registered_at": b.created_at.isoformat() if b.created_at else None,
            "verified_at": wgh.verified_at.isoformat() if wgh else None,
            "sold_at": trx.transacted_at.isoformat() if trx else None,
            "claimed_at": ldg.claimed_at.isoformat() if (ldg and ldg.claimed_at) else None,
        },
    }

@router.get("")
def list_batches(
    desa_code: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    approx_weight_kg: Optional[float] = Query(default=None),
    category_id: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(WasteBatch).join(WasteSource, WasteBatch.source_id == WasteSource.source_id)
    if current_user.role == "KADER_DESA" and current_user.entity_ref_id:
        query = query.filter(WasteSource.desa_code == current_user.entity_ref_id)
    elif desa_code:
        query = query.filter(WasteSource.desa_code == desa_code)
    if status_filter:
        query = query.filter(WasteBatch.status == status_filter)
    if category_id:
        query = query.filter(WasteBatch.category_id == category_id)
    if approx_weight_kg is not None:
        query = query.filter(WasteBatch.source_weight_kg >= approx_weight_kg * 0.85, WasteBatch.source_weight_kg <= approx_weight_kg * 1.15)
    batches = query.order_by(WasteBatch.created_at.desc()).all()
    return {"status": "success", "total_records": len(batches), "batches": [_serialize_batch(db, b) for b in batches]}

@router.post("", status_code=status.HTTP_201_CREATED)
def create_batch(
    req: BatchCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("KADER_DESA")),
):
    dup = db.query(WasteBatch).filter(WasteBatch.client_sync_uuid == req.client_sync_uuid).first()
    if dup:
        return {"status": "success", "message": "Idempotent sync", "data": _serialize_batch(db, dup)}
    src = db.query(WasteSource).filter(WasteSource.source_id == req.source_id).first()
    if not src:
        raise HTTPException(status_code=404, detail="Sumber KK tidak ditemukan")
    if current_user.entity_ref_id and src.desa_code != current_user.entity_ref_id:
        raise HTTPException(status_code=403, detail="Sumber KK bukan milik wilayah desa Anda")
    active_sch = db.query(PickupSchedule).filter(
        PickupSchedule.desa_code == src.desa_code,
        PickupSchedule.scheduled_date == date.today(),
        PickupSchedule.status.in_(["SCHEDULED", "IN_TRANSIT"]),
    ).first()
    batch_code = f"BATCH-{src.desa_code.replace('-', '')}-{uuid.uuid4().hex[:6].upper()}"
    new_batch = WasteBatch(
        batch_id=str(uuid.uuid4()),
        batch_code=batch_code,
        source_id=src.source_id,
        category_id=req.category_id,
        schedule_id=active_sch.schedule_id if active_sch else None,
        source_weight_kg=req.source_weight_kg,
        status="TERDAFTAR_SUMBER",
        client_sync_uuid=req.client_sync_uuid,
        created_by=current_user.user_id,
        created_at=datetime.now(timezone.utc),
    )
    db.add(new_batch)
    db.add(
        AuditLog(
            log_id=str(uuid.uuid4()),
            actor_user_id=current_user.user_id,
            action_type="REGISTER_BATCH",
            target_entity_id=new_batch.batch_id,
            details_json=json.dumps({
                "batch_code": new_batch.batch_code,
                "category_id": new_batch.category_id,
                "source_weight_kg": new_batch.source_weight_kg,
                "desa_code": src.desa_code,
                "kk_number": src.kk_number,
            }),
            created_at=new_batch.created_at,
        )
    )
    db.commit()
    db.refresh(new_batch)
    return {
        "status": "success",
        "message": "Setoran berhasil dicatat",
        "data": {**_serialize_batch(db, new_batch), "qr_payload": f"TRASHNUSANTARA:{new_batch.batch_code}:{new_batch.category_id}:{new_batch.source_weight_kg:.2f}"},
    }
