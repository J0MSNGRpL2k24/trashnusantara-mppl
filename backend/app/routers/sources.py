import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User, WasteSource
from app.schemas import SourceCreate
from app.security import get_current_user, require_roles

router = APIRouter(prefix="/api/v1/sources", tags=["Waste Sources (KK)"])

@router.get("")
def list_sources(
    desa_code: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(WasteSource)
    if current_user.role == "KADER_DESA" and current_user.entity_ref_id:
        query = query.filter(WasteSource.desa_code == current_user.entity_ref_id)
    elif desa_code:
        query = query.filter(WasteSource.desa_code == desa_code)
    rows = query.order_by(WasteSource.desa_code, WasteSource.source_id).all()
    return {
        "status": "success",
        "total": len(rows),
        "sources": [
            {
                "source_id": s.source_id,
                "desa_code": s.desa_code,
                "desa_name": s.desa_name,
                "kk_number": s.kk_number,
                "head_of_family": s.head_of_family,
                "status_aktif": s.status_aktif,
            }
            for s in rows
        ],
    }

@router.post("", status_code=status.HTTP_201_CREATED)
def create_source(
    req: SourceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("KADER_DESA", "ADMIN_DLH_KOPERASI")),
):
    if current_user.role == "KADER_DESA" and current_user.entity_ref_id != req.desa_code:
        raise HTTPException(status_code=403, detail="Kader Desa hanya dapat mendaftarkan KK di desanya sendiri.")
    if db.query(WasteSource).filter(WasteSource.kk_number == req.kk_number).first():
        raise HTTPException(status_code=409, detail=f"Nomor KK {req.kk_number} sudah terdaftar.")
    new_source = WasteSource(
        source_id=f"SRC-{req.desa_code}-{uuid.uuid4().hex[:6].upper()}",
        desa_code=req.desa_code,
        desa_name=req.desa_name,
        kk_number=req.kk_number,
        head_of_family=req.head_of_family,
        status_aktif=True,
        registered_by=current_user.user_id,
    )
    db.add(new_source)
    db.commit()
    return {"status": "success", "data": {"source_id": new_source.source_id, "kk_number": new_source.kk_number}}
