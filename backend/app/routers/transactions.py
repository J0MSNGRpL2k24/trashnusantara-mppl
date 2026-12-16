from datetime import datetime, timezone
import json
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import AuditLog, MaterialCategory, MaterialTransaction, User, WasteBatch
from app.schemas import TransactionCollectRequest
from app.security import decrypt_price, encrypt_price, get_current_user, require_roles

router = APIRouter(prefix="/api/v1/transactions", tags=["Collector Transactions & Price Privacy"])


@router.get("")
def list_transactions(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("PENGEPUL", "ADMIN_DLH_KOPERASI")),
):
    rows = db.query(MaterialTransaction).order_by(MaterialTransaction.transacted_at.desc()).all()
    items = []
    for trx in rows:
        batch = db.query(WasteBatch).filter(WasteBatch.batch_id == trx.batch_id).first()
        is_owner = current_user.role == "PENGEPUL" and current_user.entity_ref_id == trx.collector_id
        # Admin DLH melihat agregat/audit atau restricted sesuai kebijakan privasi perdagangan
        can_decrypt = is_owner

        items.append(
            {
                "transaction_id": trx.transaction_id,
                "batch_code": batch.batch_code if batch else None,
                "collector_id": trx.collector_id,
                "category_id": batch.category_id if batch else None,
                "sold_weight_kg": trx.sold_weight_kg,
                "unit_price_idr": decrypt_price(trx.unit_price_encrypted) if can_decrypt else None,
                "total_amount_idr": decrypt_price(trx.total_amount_encrypted) if can_decrypt else None,
                "privacy_state": "DECRYPTED_OWNER" if can_decrypt else "ENCRYPTED_RESTRICTED",
                "transacted_at": trx.transacted_at.isoformat(),
            }
        )

    return {
        "status": "success",
        "viewer_role": current_user.role,
        "viewer_collector_id": current_user.entity_ref_id,
        "transactions": items,
    }


@router.get("/reference-prices")
def list_reference_prices(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cats = db.query(MaterialCategory).all()
    return {
        "status": "success",
        "categories": [
            {
                "category_id": c.category_id,
                "category_name": c.category_name,
                "min_ref_price_idr_per_kg": c.min_ref_price_idr_per_kg,
                "base_incentive_points_per_kg": c.base_incentive_points_per_kg,
            }
            for c in cats
        ],
    }


@router.post("/collect", status_code=status.HTTP_201_CREATED)
def collect_material(
    req: TransactionCollectRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("PENGEPUL")),
):
    collector_id = current_user.entity_ref_id or req.collector_id
    if not collector_id:
        raise HTTPException(status_code=400, detail="Identitas pengepul tidak ditemukan")

    batch = db.query(WasteBatch).filter(WasteBatch.batch_code == req.batch_code).first()
    if not batch:
        raise HTTPException(status_code=404, detail=f"Batch {req.batch_code} tidak ditemukan")

    if batch.status != "TERVERIFIKASI_TPS3R":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Batch {batch.batch_code} berstatus {batch.status} dan tidak tersedia untuk serah-terima.",
        )

    total_amount = round(req.sold_weight_kg * req.unit_price_idr, 2)
    now = datetime.now(timezone.utc)
    trx = MaterialTransaction(
        transaction_id=f"TRX-{uuid.uuid4().hex[:8].upper()}",
        batch_id=batch.batch_id,
        collector_id=collector_id,
        sold_weight_kg=req.sold_weight_kg,
        unit_price_encrypted=encrypt_price(req.unit_price_idr),
        total_amount_encrypted=encrypt_price(total_amount),
        transacted_at=now,
    )
    batch.status = "TERJUAL_PENGEPUL"
    db.add(trx)
    db.add(
        AuditLog(
            log_id=str(uuid.uuid4()),
            actor_user_id=current_user.user_id,
            action_type="COLLECT_TRANSACTION",
            target_entity_id=batch.batch_id,
            details_json=json.dumps({"batch_code": batch.batch_code, "collector_id": collector_id, "category_id": batch.category_id, "sold_weight_kg": req.sold_weight_kg, "unit_price_idr": req.unit_price_idr, "total_amount_idr": total_amount}),
            created_at=now,
        )
    )
    db.commit()

    return {
        "status": "success",
        "message": "Serah-terima material berhasil diverifikasi dan harga diamankan",
        "data": {
            "transaction_id": trx.transaction_id,
            "batch_code": batch.batch_code,
            "collector_id": collector_id,
            "sold_weight_kg": req.sold_weight_kg,
            "total_amount_idr": total_amount,
            "privacy_state": "ENCRYPTED_AT_REST",
            "new_batch_status": batch.status,
            "transacted_at": now.isoformat(),
        },
    }
