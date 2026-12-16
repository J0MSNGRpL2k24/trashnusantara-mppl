from datetime import datetime, timezone
import json
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import AuditLog, MaterialCategory, QualityGrade, User, WasteBatch, WeighingLog
from app.schemas import WeighingVerifyRequest
from app.security import require_roles

router = APIRouter(prefix="/api/v1/weighings", tags=["TPS3R Weighings & Quality"])


@router.post("/verify")
def verify_weighing(
    req: WeighingVerifyRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("OPERATOR_TPS3R")),
):
    batch = db.query(WasteBatch).filter(WasteBatch.batch_code == req.batch_code).first()
    if not batch:
        raise HTTPException(status_code=404, detail=f"Batch {req.batch_code} tidak ditemukan")

    existing_log = db.query(WeighingLog).filter(WeighingLog.batch_id == batch.batch_id).first()
    if existing_log or batch.status != "TERDAFTAR_SUMBER":
        db.add(
            AuditLog(
                log_id=str(uuid.uuid4()),
                actor_user_id=current_user.user_id,
                action_type="CONFLICT_DETECTED",
                target_entity_id=batch.batch_id,
                details_json=json.dumps({"batch_code": batch.batch_code, "attempted_status": batch.status}),
                created_at=datetime.now(timezone.utc),
            )
        )
        db.commit()
        verified_time = existing_log.verified_at.isoformat() if existing_log else "sebelumnya"
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "status": "error",
                "error_code": "ERR_DOUBLE_COUNTING_PREVENTED",
                "message": f"ID Batch {batch.batch_code} sudah diverifikasi pada {verified_time} (status: {batch.status}) dan tidak dapat diproses ulang.",
            },
        )

    grade = db.query(QualityGrade).filter(QualityGrade.grade_code == req.grade_code).first()
    cat = db.query(MaterialCategory).filter(MaterialCategory.category_id == batch.category_id).first()
    if not grade or not cat:
        raise HTTPException(status_code=400, detail="Grade mutu atau kategori material tidak valid")

    net_weight = round(req.gross_weight_kg * (1.0 - (req.contamination_pct / 100.0)), 2)
    variance = round(req.gross_weight_kg - batch.source_weight_kg, 2)
    prev_status = batch.status
    now = datetime.now(timezone.utc)

    # Grade C (>25% kontaminasi) dialihkan ke residu (koefisien 0.0)
    new_status = "RESIDU_TPA" if req.grade_code == "GRADE_C" else "TERVERIFIKASI_TPS3R"
    batch.verified_net_weight_kg = net_weight
    batch.grade_code = req.grade_code
    batch.status = new_status

    wgh = WeighingLog(
        weighing_id=str(uuid.uuid4()),
        batch_id=batch.batch_id,
        tps3r_id=req.tps3r_id,
        gross_weight_kg=req.gross_weight_kg,
        contamination_pct=req.contamination_pct,
        net_weight_kg=net_weight,
        weight_variance_kg=variance,
        operator_id=current_user.user_id,
        verified_at=now,
    )
    db.add(wgh)
    db.add(
        AuditLog(
            log_id=str(uuid.uuid4()),
            actor_user_id=current_user.user_id,
            action_type="VERIFY_BATCH",
            target_entity_id=batch.batch_id,
            details_json=json.dumps({"batch_code": batch.batch_code, "category_id": batch.category_id, "gross_weight_kg": req.gross_weight_kg, "contamination_pct": req.contamination_pct, "net_weight_kg": net_weight, "grade": req.grade_code, "new_status": new_status}),
            created_at=now,
        )
    )
    db.commit()

    est_points = round(net_weight * cat.base_incentive_points_per_kg * grade.incentive_multiplier, 2)
    return {
        "status": "success",
        "message": "Batch berhasil diverifikasi di TPS3R",
        "data": {
            "batch_code": batch.batch_code,
            "previous_status": prev_status,
            "current_status": new_status,
            "verified_net_weight_kg": net_weight,
            "weight_variance_kg": variance,
            "grade_code": req.grade_code,
            "estimated_incentive_points": est_points,
        },
    }
