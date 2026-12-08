"""Idempotent local development seed script for DOGO demo products, pricing rules, and tracking shipments."""

from datetime import UTC, datetime, timedelta
from decimal import Decimal
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sqlalchemy import select  # noqa: E402

from app.core.security import hash_password  # noqa: E402
from app.db.session import SessionLocal  # noqa: E402
from app.modules.auth.models import Organization, OrganizationMembership, User  # noqa: E402
from app.modules.marketplace.models import (  # noqa: E402
    InventoryMovement,
    MerchantStoreProfile,
    Product,
    ProductCategory,
)
from app.modules.pricing.models import PricingQuote, PricingRule  # noqa: E402
from app.modules.shipments.models import Shipment, ShipmentEvent  # noqa: E402


DEMO_ORG_NAME = "DOGO Demo Store & Logistics"
DEMO_STORE_SLUG = "dogo-demo-mall"

DEMO_PRODUCTS = [
    ("electronics-phones", "Samsung Galaxy A55 5G (128GB)", "Unlocked dual-SIM smartphone with 6.6-inch Super AMOLED display.", 48500000, 14),
    ("electronics-phones", "Anker PowerCore 20,000mAh Power Bank", "High-capacity USB-C fast charging portable battery.", 3850000, 32),
    ("fashion", "Lagos Linen Overshirt — Navy", "Breathable tailored overshirt crafted from lightweight cotton-linen.", 2450000, 20),
    ("groceries", "Premium Basmati Rice (5kg Bag)", "Long-grain aromatic rice sealed for freshness.", 1420000, 45),
    ("beauty-personal-care", "Shea & Aloe Daily Grooming Kit", "Cold-pressed shea butter balm, cleanser, and hydrating mist.", 1180000, 28),
    ("home-kitchen", "Stainless Electric Kettle 1.8L", "Rapid-boil kettle with auto shut-off and dry-boil protection.", 1950000, 18),
    ("shoes-bags", "Leather Weekender Tote", "Structured carry-on travel tote with padded laptop sleeve.", 5200000, 11),
    ("books-office", "Ergonomic Aluminum Laptop Stand", "Foldable 6-angle riser for 11–16 inch laptops.", 1650000, 25),
]

DEMO_RULES = [
    ("lekki", "ikeja", "standard", "NGN", 250000, 25000),
    ("ibadan", "lagos", "standard", "NGN", 120000, 5000),
    ("ibadan", "lagos", "express", "NGN", 220000, 8000),
    ("lagos", "abuja", "standard", "NGN", 450000, 12000),
]

DEMO_SHIPMENTS = [
    {
        "tracking_number": "DGO-DEMO-1001",
        "waybill_number": "WB-DEMO-1001",
        "qr_verification_code": "QR-DEMO-1001",
        "origin_zone": "lekki",
        "destination_zone": "ikeja",
        "delivery_tier": "standard",
        "weight_kg": Decimal("2.400"),
        "pickup_address": "14 Admiralty Way, Lekki Phase 1, Lagos",
        "destination_address": "22 Allen Avenue, Ikeja, Lagos",
        "recipient_name": "Ada Okafor",
        "recipient_phone": "+2348000001001",
        "package_category": "electronics",
        "amount_minor": 310000,
        "status": "in_transit",
        "events": [
            ("requested", "Shipment booked"),
            ("pickup_scheduled", "Pickup scheduled for Lekki hub"),
            ("picked_up", "Parcel collected from sender"),
            ("in_transit", "Line-haul in transit across Third Mainland Bridge"),
        ],
    },
    {
        "tracking_number": "DGO-DEMO-1002",
        "waybill_number": "WB-DEMO-1002",
        "qr_verification_code": "QR-DEMO-1002",
        "origin_zone": "ibadan",
        "destination_zone": "lagos",
        "delivery_tier": "express",
        "weight_kg": Decimal("1.500"),
        "pickup_address": "8 Ring Road, Ibadan",
        "destination_address": "5 Bode Thomas Street, Surulere, Lagos",
        "recipient_name": "Tunde Bakare",
        "recipient_phone": "+2348000001002",
        "package_category": "parcel",
        "amount_minor": 232000,
        "status": "out_for_delivery",
        "events": [
            ("requested", "Shipment booked"),
            ("pickup_scheduled", "Courier dispatched to Ibadan pickup"),
            ("picked_up", "Parcel scanned at origin"),
            ("in_transit", "Arrived at Lagos Mainland sorting hub"),
            ("out_for_delivery", "Assigned to last-mile rider"),
        ],
    },
    {
        "tracking_number": "DGO-DEMO-1003",
        "waybill_number": "WB-DEMO-1003",
        "qr_verification_code": "QR-DEMO-1003",
        "origin_zone": "lagos",
        "destination_zone": "abuja",
        "delivery_tier": "standard",
        "weight_kg": Decimal("3.200"),
        "pickup_address": "31 Adeola Odeku, Victoria Island, Lagos",
        "destination_address": "12 Aminu Kano Crescent, Wuse II, Abuja",
        "recipient_name": "Zainab Musa",
        "recipient_phone": "+2348000001003",
        "package_category": "documents",
        "amount_minor": 488400,
        "status": "delivered",
        "events": [
            ("requested", "Shipment booked"),
            ("pickup_scheduled", "Pickup confirmed"),
            ("picked_up", "Collected from Victoria Island"),
            ("in_transit", "Dispatched to Abuja central hub"),
            ("out_for_delivery", "Out with Abuja rider"),
            ("delivered", "Delivered with OTP confirmation"),
        ],
    },
]


def seed() -> None:
    with SessionLocal() as db:
        users = list(db.scalars(select(User).order_by(User.created_at.asc())))
        if not users:
            demo_user = User(
                email="demo@dogo.local",
                full_name="DOGO Demo Owner",
                phone="+2348000000001",
                password_hash=hash_password("DogoDemoPass123!"),
                email_verified=True,
            )
            db.add(demo_user)
            db.flush()
            users = [demo_user]

        primary_user = users[0]

        org = db.scalar(select(Organization).where(Organization.name == DEMO_ORG_NAME))
        if org is None:
            org = Organization(name=DEMO_ORG_NAME, organization_type="business")
            db.add(org)
            db.flush()

        for u in users:
            existing_membership = db.scalar(
                select(OrganizationMembership).where(
                    OrganizationMembership.user_id == u.id,
                    OrganizationMembership.organization_id == org.id,
                )
            )
            if existing_membership is None:
                db.add(OrganizationMembership(user_id=u.id, organization_id=org.id, role="owner"))

        store = db.get(MerchantStoreProfile, org.id)
        if store is None:
            db.add(
                MerchantStoreProfile(
                    organization_id=org.id,
                    storefront_slug=DEMO_STORE_SLUG,
                    description="Official DOGO local demo storefront featuring electronics, fashion, groceries, and office essentials.",
                    support_email="store@dogo.local",
                    support_phone="+2348000009000",
                )
            )

        categories = {c.slug: c for c in db.scalars(select(ProductCategory))}
        created_products = 0
        for cat_slug, title, desc, price_minor, stock in DEMO_PRODUCTS:
            cat = categories.get(cat_slug)
            if cat is None:
                continue
            existing_prod = db.scalar(
                select(Product).where(Product.organization_id == org.id, Product.title == title)
            )
            if existing_prod is None:
                product = Product(
                    organization_id=org.id,
                    category_id=cat.id,
                    title=title,
                    description=desc,
                    price_minor=price_minor,
                    currency="NGN",
                    stock_quantity=stock,
                    published=True,
                )
                db.add(product)
                db.flush()
                db.add(
                    InventoryMovement(
                        organization_id=org.id,
                        product_id=product.id,
                        quantity_delta=stock,
                        reason="Demo catalog seed",
                        created_by_user_id=primary_user.id,
                    )
                )
                created_products += 1

        rules_map: dict[tuple[str, str, str], PricingRule] = {}
        created_rules = 0
        for o_zone, d_zone, tier, currency, base_minor, per_kg_minor in DEMO_RULES:
            rule = db.scalar(
                select(PricingRule).where(
                    PricingRule.origin_zone == o_zone,
                    PricingRule.destination_zone == d_zone,
                    PricingRule.delivery_tier == tier,
                )
            )
            if rule is None:
                rule = PricingRule(
                    origin_zone=o_zone,
                    destination_zone=d_zone,
                    delivery_tier=tier,
                    currency=currency,
                    base_fare_minor=base_minor,
                    per_kg_minor=per_kg_minor,
                    enabled=True,
                    created_by_user_id=primary_user.id,
                )
                db.add(rule)
                db.flush()
                created_rules += 1
            rules_map[(o_zone, d_zone, tier)] = rule

        created_shipments = 0
        now = datetime.now(UTC)
        for item in DEMO_SHIPMENTS:
            existing_ship = db.scalar(
                select(Shipment).where(Shipment.tracking_number == item["tracking_number"])
            )
            if existing_ship is not None:
                continue
            rule = rules_map[(item["origin_zone"], item["destination_zone"], item["delivery_tier"])]
            quote = PricingQuote(
                pricing_rule_id=rule.id,
                origin_zone=item["origin_zone"],
                destination_zone=item["destination_zone"],
                delivery_tier=item["delivery_tier"],
                package_weight_kg=float(item["weight_kg"]),
                amount_minor=item["amount_minor"],
                currency="NGN",
                expires_at=now + timedelta(minutes=15),
            )
            db.add(quote)
            db.flush()
            shipment = Shipment(
                organization_id=org.id,
                quote_id=quote.id,
                tracking_number=item["tracking_number"],
                waybill_number=item["waybill_number"],
                qr_verification_code=item["qr_verification_code"],
                origin_zone=item["origin_zone"],
                destination_zone=item["destination_zone"],
                delivery_tier=item["delivery_tier"],
                package_weight_kg=item["weight_kg"],
                pickup_address=item["pickup_address"],
                destination_address=item["destination_address"],
                recipient_name=item["recipient_name"],
                recipient_phone=item["recipient_phone"],
                package_category=item["package_category"],
                status=item["status"],
                amount_minor=item["amount_minor"],
                currency="NGN",
            )
            db.add(shipment)
            db.flush()
            total_events = len(item["events"])
            for idx, (ev_status, ev_note) in enumerate(item["events"]):
                event_time = now - timedelta(hours=(total_events - idx) * 2)
                db.add(
                    ShipmentEvent(
                        shipment_id=shipment.id,
                        status=ev_status,
                        note=ev_note,
                        proof_method="otp" if ev_status == "delivered" else None,
                        proof_reference="OTP-8492" if ev_status == "delivered" else None,
                        created_by_user_id=primary_user.id,
                        created_at=event_time,
                    )
                )
            created_shipments += 1

        db.commit()
        print(
            f"Seed complete: org={org.name}, store={DEMO_STORE_SLUG}, "
            f"new_products={created_products}, new_rules={created_rules}, new_shipments={created_shipments}"
        )


if __name__ == "__main__":
    seed()
