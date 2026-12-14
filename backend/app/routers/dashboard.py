from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import AuditLog, OrganizationBaseline, TpaTicket, User, WasteBatch, WasteSource, WeighingLog
from app.security import require_roles

router = APIRouter(prefix="/api/v1/dashboard", tags=["Executive Dashboard (DLH & Koperasi)"])


@router.get("/residue")
def get_residue_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("ADMIN_DLH_KOPERASI")),
):
    baselines = {b.baseline_id: b for b in db.query(OrganizationBaseline).all()}
    total_tpa_ton = db.query(func.coalesce(func.sum(TpaTicket.residue_weight_ton), 0.0)).scalar()
    total_disposal_cost = db.query(func.coalesce(func.sum(TpaTicket.disposal_cost_idr), 0.0)).scalar()
    avg_cost_per_ton = round(total_disposal_cost / total_tpa_ton, 2) if total_tpa_ton > 0 else 380000.0

    avg_contam = db.query(func.coalesce(func.avg(WeighingLog.contamination_pct), 0.0)).scalar()
    total_sources = db.query(WasteSource).count()
    active_sources = db.query(WasteSource).filter(WasteSource.status_aktif.is_(True)).count()
    active_hh_pct = round((active_sources / total_sources) * 100.0, 1) if total_sources > 0 else 0.0

    total_batches = db.query(WasteBatch).count()
    verified_batches = db.query(WasteBatch).filter(WasteBatch.status != "TERDAFTAR_SUMBER").count()
    mass_acc = round((verified_batches / total_batches) * 100.0, 1) if total_batches > 0 else 91.0

    recent_audits = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(10).all()

    return {
        "status": "success",
        "period": "2026-12",
        "kpi_comparison": {
            "tpa_waste_ton_month": {
                "baseline": baselines["BASE-TPA"].baseline_value if "BASE-TPA" in baselines else 900.0,
                "actual": round(float(total_tpa_ton), 2),
                "target_mov": baselines["BASE-TPA"].target_mov_value if "BASE-TPA" in baselines else 720.0,
            },
            "contamination_pct": {
                "baseline": baselines["BASE-CONTAM"].baseline_value if "BASE-CONTAM" in baselines else 28.0,
                "actual": round(float(avg_contam), 1),
                "target_mov": baselines["BASE-CONTAM"].target_mov_value if "BASE-CONTAM" in baselines else 15.0,
            },
            "net_cost_idr_per_ton": {
                "baseline": baselines["BASE-COST"].baseline_value if "BASE-COST" in baselines else 420000.0,
                "actual": avg_cost_per_ton,
                "target_mov": baselines["BASE-COST"].target_mov_value if "BASE-COST" in baselines else 357000.0,
            },
            "mass_balance_accuracy_pct": {
                "baseline": baselines["BASE-MASS"].baseline_value if "BASE-MASS" in baselines else 75.0,
                "actual": mass_acc,
                "target_mov": baselines["BASE-MASS"].target_mov_value if "BASE-MASS" in baselines else 92.0,
            },
            "active_households_pct": {
                "baseline": baselines["BASE-HH"].baseline_value if "BASE-HH" in baselines else 30.0,
                "actual": active_hh_pct,
                "target_mov": baselines["BASE-HH"].target_mov_value if "BASE-HH" in baselines else 60.0,
            },
        },
        "recent_audit_logs": [
            {
                "log_id": a.log_id,
                "action_type": a.action_type,
                "target_entity_id": a.target_entity_id,
                "details_json": a.details_json,
                "created_at": a.created_at.isoformat(),
            }
            for a in recent_audits
        ],
    }
