from datetime import datetime, timezone
import json
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import AuditLog, IncentiveLedger, MaterialCategory, QualityGrade, User, WasteBatch
from app.schemas import IncentiveClaimRequest
from app.security import get_current_user, require_roles

router = APIRouter(prefix="/api/v1/incentives", tags=["Village Incentives Ledger"])


@router.get("")
def list_incentives(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = db.query(IncentiveLedger).order_by(IncentiveLedger.claimed_at.desc()).all()
    return {
        "status": "success",
        "total_points": sum(r.points_awarded for r in rows),
        "ledgers": [
            {
                "ledger_id": r.ledger_id,
                "batch_id": r.batch_id,
                "source_id": r.source_id,
                "points_awarded": r.points_awarded,
                "claim_status": r.claim_status,
                "claimed_at": r.claimed_at.isoformat() if r.claimed_at else None,
            }
            for r in rows
        ],
    }


@router.post("/claim")
def claim_incentive(
    req: IncentiveClaimRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN_DLH_KOPERASI")),
):
    batch = db.query(WasteBatch).filter(WasteBatch.batch_code == req.batch_code).first()
    if not batch:
        raise HTTPException(status_code=404, detail=f"Batch {req.batch_code} tidak ditemukan")

    existing = db.query(IncentiveLedger).filter(IncentiveLedger.batch_id == batch.batch_id).first()
    if existing or batch.status == "CLAIMED":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Klaim ganda ditolak: Batch {batch.batch_code} sudah diklaim sebelumnya.",
        )

    if batch.status not in ("TERVERIFIKASI_TPS3R", "TERJUAL_PENGEPUL"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Batch {batch.batch_code} masih berstatus {batch.status} dan belum lolos verifikasi TPS3R/Pengepul.",
        )

    cat = db.query(MaterialCategory).filter(MaterialCategory.category_id == batch.category_id).first()
    grade = db.query(QualityGrade).filter(QualityGrade.grade_code == batch.grade_code).first()
    net_w = batch.verified_net_weight_kg or 0.0
    mult = grade.incentive_multiplier if grade else 0.0
    base_pts = cat.base_incentive_points_per_kg if cat else 0.0
    points = round(net_w * base_pts * mult, 2)

    now = datetime.now(timezone.utc)
    ledger = IncentiveLedger(
        ledger_id=f"LDG-{uuid.uuid4().hex[:8].upper()}",
        batch_id=batch.batch_id,
        source_id=batch.source_id,
        points_awarded=points,
        claim_status="CLAIMED",
        approved_by=current_user.user_id,
        claimed_at=now,
    )
    batch.status = "CLAIMED"
    db.add(ledger)
    db.add(
        AuditLog(
            log_id=str(uuid.uuid4()),
            actor_user_id=current_user.user_id,
            action_type="CLAIM_INCENTIVE",
            target_entity_id=batch.batch_id,
            details_json=json.dumps({"batch_code": batch.batch_code, "points_awarded": points, "notes": req.notes}),
            created_at=now,
        )
    )
    db.commit()

    return {
        "status": "success",
        "message": "Insentif berhasil dihitung dan dikunci pada buku besar",
        "data": {
            "ledger_id": ledger.ledger_id,
            "batch_code": batch.batch_code,
            "source_id": batch.source_id,
            "verified_net_weight_kg": net_w,
            "quality_multiplier": mult,
            "points_awarded": points,
            "claim_status": "CLAIMED",
            "approved_by": current_user.user_id,
            "claimed_at": now.isoformat(),
        },
    }
