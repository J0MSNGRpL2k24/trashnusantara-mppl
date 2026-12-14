from datetime import datetime, timezone
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import PickupSchedule, TpaTicket, User
from app.schemas import PickupScheduleCreate, TpaTicketCreate
from app.security import get_current_user, require_roles

router = APIRouter(prefix="/api/v1", tags=["Pickups & TPA Tickets"])


@router.get("/pickups")
def list_pickups(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = db.query(PickupSchedule).order_by(PickupSchedule.scheduled_date.desc()).all()
    return {
        "status": "success",
        "pickups": [
            {
                "schedule_id": p.schedule_id,
                "desa_code": p.desa_code,
                "tps3r_id": p.tps3r_id,
                "scheduled_date": p.scheduled_date.isoformat(),
                "vehicle_plate": p.vehicle_plate,
                "status": p.status,
            }
            for p in rows
        ],
    }


@router.post("/pickups", status_code=status.HTTP_201_CREATED)
def create_pickup(
    req: PickupScheduleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("OPERATOR_TPS3R", "ADMIN_DLH_KOPERASI")),
):
    sch = PickupSchedule(
        schedule_id=f"SCH-{uuid.uuid4().hex[:8].upper()}",
        desa_code=req.desa_code,
        tps3r_id=req.tps3r_id,
        scheduled_date=req.scheduled_date,
        vehicle_plate=req.vehicle_plate,
        status="SCHEDULED",
    )
    db.add(sch)
    db.commit()
    return {"status": "success", "data": {"schedule_id": sch.schedule_id, "vehicle_plate": sch.vehicle_plate}}


@router.post("/tpa-tickets", status_code=status.HTTP_201_CREATED)
def create_tpa_ticket(
    req: TpaTicketCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("OPERATOR_TPS3R", "ADMIN_DLH_KOPERASI")),
):
    if db.query(TpaTicket).filter(TpaTicket.ticket_number == req.ticket_number).first():
        raise HTTPException(status_code=409, detail=f"Nomor tiket TPA {req.ticket_number} sudah tercatat")

    tkt = TpaTicket(
        ticket_id=f"TKT-{uuid.uuid4().hex[:8].upper()}",
        tps3r_id=req.tps3r_id,
        ticket_number=req.ticket_number,
        residue_weight_ton=req.residue_weight_ton,
        disposal_cost_idr=req.disposal_cost_idr,
        recorded_at=datetime.now(timezone.utc),
    )
    db.add(tkt)
    db.commit()
    return {
        "status": "success",
        "message": "Tiket jembatan timbang residu TPA berhasil dicatat",
        "data": {"ticket_id": tkt.ticket_id, "ticket_number": tkt.ticket_number, "residue_weight_ton": tkt.residue_weight_ton},
    }
