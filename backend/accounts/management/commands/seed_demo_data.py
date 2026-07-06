import os
from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from django.utils import timezone
from decimal import Decimal

from accounts.models import (
    PickupTask, PickupTaskItem, WasteVerification, WasteVerificationItem,
    WasteDispute, Order, ProviderPayment, FertilizerStock, FertilizerReview,
    WasteToFertilizerBatch, BatchContribution, DeliveryStatusEvent,
    SupportTicket, Leave, Recommendation, FacilitySettings, Notification
)

class Command(BaseCommand):
    """
    Seeds the VeggieLoop database with test accounts and standard workflow states
    to enable end-to-end frontend developer sandbox testing.
    Run with: python manage.py seed_demo_data
    """
    help = 'Seeds the database with six demo role accounts and linked workflow records for testing.'

    def handle(self, *args, **options):
        User = get_user_model()
        self.stdout.write(self.style.WARNING("Starting demo database seeding..."))
        
        # 1. Create or get test users with standardized passwords
        users_data = [
            {"email": "admin@gmail.com", "password": "admin123", "name": "Demo Admin", "role": "admin"},
            {"email": "provider@gmail.com", "password": "provider123", "name": "Demo Provider", "role": "provider"},
            {"email": "driver@gmail.com", "password": "driver123", "name": "Demo Driver", "role": "worker", "sub_role": "driver"},
            {"email": "helper@gmail.com", "password": "helper123", "name": "Demo Helper", "role": "worker", "sub_role": "helper"},
            {"email": "manager@gmail.com", "password": "manager123", "name": "Demo Manager", "role": "fertilizer_manager"},
            {"email": "buyer@gmail.com", "password": "buyer123", "name": "Demo Buyer", "role": "buyer"},
        ]
        
        seeded_users = {}
        for ud in users_data:
            user, created = User.objects.get_or_create(email=ud["email"])
            user.set_password(ud["password"])
            user.name = ud["name"]
            user.role = ud["role"]
            if "sub_role" in ud:
                user.sub_role = ud["sub_role"]
            user.is_active = True
            user.is_available = True
            user.save()
            key = ud.get("sub_role") if ud.get("sub_role") else ud["role"]
            seeded_users[key] = user
            self.stdout.write(f"User {user.email} ({user.role}) seeded successfully.")

        # Resolve references
        admin = seeded_users["admin"]
        provider = seeded_users["provider"]
        driver = seeded_users["driver"]
        helper = seeded_users["helper"]
        manager = seeded_users["fertilizer_manager"]
        buyer = seeded_users["buyer"]

        # Clean existing workflow records to prevent validation/integrity/OneToOne/ProtectedError errors
        WasteToFertilizerBatch.objects.all().delete()
        Order.objects.all().delete()
        PickupTask.objects.all().delete()
        FertilizerStock.objects.all().delete()
        SupportTicket.objects.all().delete()
        Leave.objects.all().delete()
        Recommendation.objects.all().delete()
        Notification.objects.all().delete()
        FacilitySettings.objects.all().delete()
        
        self.stdout.write("Prior workflow database records cleared.")

        # 2. Seed Fertilizer Product
        fertilizer = FertilizerStock.objects.create(
            name="EcoGro Compost",
            quantity_kg=Decimal("500.00"),
            price_per_kg=Decimal("12.00"),
            slug="ecogro-compost",
            description="Premium organic compost for all garden vegetable needs.",
            category="Organic",
            crop_suitability="Tomato, Cabbage, Carrot",
            usage_instructions="Apply 1kg per 10 square meters.",
            nutrient_summary="Nitrogen: 4%, Phosphorus: 3%, Potassium: 4%",
            is_available=True
        )
        self.stdout.write("Fertilizer product 'EcoGro Compost' created.")

        # 3. Seed Facility Settings for Fertilizer Manager
        FacilitySettings.objects.create(
            manager=manager,
            facility_name="EcoGro Central Facility",
            address="456 Processing St, Green City",
            phone="555-0199",
            operating_hours="8:00 AM - 5:00 PM",
            daily_processing_capacity_kg=Decimal("1000.00"),
            conversion_ratio=Decimal("0.5000"),
            is_accepting_waste=True
        )
        self.stdout.write("Facility Settings seeded.")

        # 4. Seed Pickups (Various States)

        # State A: One pending pickup
        pickup_pending = PickupTask.objects.create(
            provider=provider,
            status="pending",
            waste_type="Mixed Vegetable Waste",
            estimated_quantity=Decimal("50.00"),
            description="Overripe tomatoes and carrot trimmings."
        )
        PickupTaskItem.objects.create(pickup_task=pickup_pending, waste_name="Tomato", estimated_quantity=Decimal("20.00"))
        PickupTaskItem.objects.create(pickup_task=pickup_pending, waste_name="Carrot", estimated_quantity=Decimal("30.00"))

        # State B: One assigned pickup awaiting provider confirmation
        pickup_assigned = PickupTask.objects.create(
            provider=provider,
            driver=driver,
            helper=helper,
            status="assigned",
            waste_type="Leafy Greens",
            estimated_quantity=Decimal("30.00"),
            provider_confirmed=False
        )
        PickupTaskItem.objects.create(pickup_task=pickup_assigned, waste_name="Cabbage", estimated_quantity=Decimal("30.00"))

        # State C: One in-progress pickup ready for helper verification
        pickup_inprogress = PickupTask.objects.create(
            provider=provider,
            driver=driver,
            helper=helper,
            status="in_progress",
            waste_type="Mixed Greens",
            estimated_quantity=Decimal("40.00"),
            actual_quantity_collected=Decimal("40.00"),
            provider_confirmed=True
        )
        PickupTaskItem.objects.create(pickup_task=pickup_inprogress, waste_name="Lettuce", estimated_quantity=Decimal("40.00"), actual_quantity_collected=Decimal("40.00"))

        # State D: One quantity dispute
        pickup_disputed_task = PickupTask.objects.create(
            provider=provider,
            driver=driver,
            helper=helper,
            status="completed",
            waste_type="Cucumbers",
            estimated_quantity=Decimal("50.00"),
            actual_quantity_collected=Decimal("50.00"),
            provider_confirmed=True
        )
        item_disp = PickupTaskItem.objects.create(pickup_task=pickup_disputed_task, waste_name="Cucumber", estimated_quantity=Decimal("50.00"), actual_quantity_collected=Decimal("50.00"))
        
        verification_disp = WasteVerification.objects.create(
            pickup_task=pickup_disputed_task,
            helper=helper,
            estimated_quantity=Decimal("50.00"),
            actual_quantity=Decimal("45.00"),
            difference_reason="5kg of spoiled cucumber discarded"
        )
        WasteVerificationItem.objects.create(
            verification=verification_disp,
            pickup_task_item=item_disp,
            actual_quantity=Decimal("45.00"),
            difference_reason="Spoiled"
        )
        # Note: Dispute created
        WasteDispute.objects.get_or_create(
            verification=verification_disp,
            provider=provider,
            status="awaiting_provider"
        )

        # State E: One completed pickup ready for conversion
        pickup_ready_conv = PickupTask.objects.create(
            provider=provider,
            driver=driver,
            helper=helper,
            status="completed",
            waste_type="Cabbage and Squash",
            estimated_quantity=Decimal("25.00"),
            actual_quantity_collected=Decimal("25.00"),
            provider_confirmed=True,
            is_converted=False
        )
        item_conv = PickupTaskItem.objects.create(pickup_task=pickup_ready_conv, waste_name="Cabbage", estimated_quantity=Decimal("25.00"), actual_quantity_collected=Decimal("25.00"))
        verification_conv = WasteVerification.objects.create(
            pickup_task=pickup_ready_conv,
            helper=helper,
            estimated_quantity=Decimal("25.00"),
            actual_quantity=Decimal("25.00"),
            difference_reason=""
        )
        WasteVerificationItem.objects.create(
            verification=verification_conv,
            pickup_task_item=item_conv,
            actual_quantity=Decimal("25.00")
        )

        # State F: One completed pickup already converted (to support batch and processing batch)
        pickup_converted1 = PickupTask.objects.create(
            provider=provider,
            driver=driver,
            helper=helper,
            status="completed",
            waste_type="Cabbage",
            estimated_quantity=Decimal("35.00"),
            actual_quantity_collected=Decimal("35.00"),
            provider_confirmed=True,
            is_converted=True
        )
        item_conv1 = PickupTaskItem.objects.create(pickup_task=pickup_converted1, waste_name="Cabbage", estimated_quantity=Decimal("35.00"), actual_quantity_collected=Decimal("35.00"))
        verification_conv1 = WasteVerification.objects.create(
            pickup_task=pickup_converted1,
            helper=helper,
            estimated_quantity=Decimal("35.00"),
            actual_quantity=Decimal("35.00")
        )
        WasteVerificationItem.objects.create(verification=verification_conv1, pickup_task_item=item_conv1, actual_quantity=Decimal("35.00"))

        pickup_converted2 = PickupTask.objects.create(
            provider=provider,
            driver=driver,
            helper=helper,
            status="completed",
            waste_type="Potato Waste",
            estimated_quantity=Decimal("65.00"),
            actual_quantity_collected=Decimal("65.00"),
            provider_confirmed=True,
            is_converted=True
        )
        item_conv2 = PickupTaskItem.objects.create(pickup_task=pickup_converted2, waste_name="Potato", estimated_quantity=Decimal("65.00"), actual_quantity_collected=Decimal("65.00"))
        verification_conv2 = WasteVerification.objects.create(
            pickup_task=pickup_converted2,
            helper=helper,
            estimated_quantity=Decimal("65.00"),
            actual_quantity=Decimal("65.00")
        )
        WasteVerificationItem.objects.create(verification=verification_conv2, pickup_task_item=item_conv2, actual_quantity=Decimal("65.00"))

        self.stdout.write("Pickup tasks, verifications, and disputes seeded.")

        # 5. Seed Batches (Various States)

        # State A: One processing batch
        batch_processing = WasteToFertilizerBatch.objects.create(
            fertilizer_stock=fertilizer,
            status="processing",
            waste_processed_kg=Decimal("35.00")
        )
        BatchContribution.objects.create(
            batch=batch_processing,
            pickup_task=pickup_converted1,
            provider=provider,
            verified_quantity_kg=Decimal("35.00"),
            contribution_value=Decimal("70.00")
        )

        # State B: One completed batch (needed for completed orders and wage distribution)
        batch_completed = WasteToFertilizerBatch.objects.create(
            fertilizer_stock=fertilizer,
            status="completed",
            waste_processed_kg=Decimal("65.00"),
            fertilizer_produced_kg=Decimal("32.50"),
            processed_at=timezone.now()
        )
        BatchContribution.objects.create(
            batch=batch_completed,
            pickup_task=pickup_converted2,
            provider=provider,
            verified_quantity_kg=Decimal("65.00"),
            contribution_value=Decimal("130.00")
        )

        self.stdout.write("Batches and contributions seeded.")

        # 6. Seed Orders (Various States)

        # State A: One pending buyer order
        Order.objects.create(
            buyer=buyer,
            fertilizer=fertilizer,
            quantity=Decimal("10.00"),
            total_price=Decimal("120.00"),
            delivery_address="123 Buyer St, Springfield",
            status="pending",
            delivery_status="pending",
            payment_status="pending",
            payment_method="cash_on_delivery"
        )

        # State B: One assigned delivery
        order_assigned = Order.objects.create(
            buyer=buyer,
            fertilizer=fertilizer,
            quantity=Decimal("15.00"),
            total_price=Decimal("180.00"),
            delivery_address="456 Main St, Springfield",
            status="confirmed",
            delivery_status="assigned",
            delivery_driver=driver,
            payment_status="pending",
            payment_method="cash_on_delivery"
        )
        DeliveryStatusEvent.objects.create(
            order=order_assigned,
            status="assigned",
            changed_by=admin,
            remarks=f"Driver {driver.email} assigned."
        )

        # State C: One delivered order awaiting Buyer confirmation
        order_delivered = Order.objects.create(
            buyer=buyer,
            fertilizer=fertilizer,
            quantity=Decimal("20.00"),
            total_price=Decimal("240.00"),
            delivery_address="789 Park Rd, Springfield",
            status="processing",
            delivery_status="delivered",
            delivery_driver=driver,
            payment_status="pending",
            payment_method="cash_on_delivery",
            delivered_at=timezone.now()
        )
        DeliveryStatusEvent.objects.create(
            order=order_delivered,
            status="assigned",
            changed_by=admin,
            remarks=f"Driver {driver.email} assigned."
        )
        DeliveryStatusEvent.objects.create(
            order=order_delivered,
            status="out_for_delivery",
            changed_by=driver,
            remarks="Leaving facility."
        )
        DeliveryStatusEvent.objects.create(
            order=order_delivered,
            status="delivered",
            changed_by=driver,
            remarks="Delivered to front door."
        )

        # State D: One completed order eligible for wage distribution
        order_completed = Order.objects.create(
            buyer=buyer,
            fertilizer=fertilizer,
            quantity=Decimal("30.00"),
            total_price=Decimal("360.00"),
            delivery_address="101 Pine St, Springfield",
            status="completed",
            delivery_status="delivered",
            delivery_driver=driver,
            payment_status="paid",
            payment_method="cash_on_delivery",
            delivered_at=timezone.now(),
            confirmed_at=timezone.now(),
            paid_at=timezone.now()
        )
        DeliveryStatusEvent.objects.create(
            order=order_completed,
            status="confirmed_delivery",
            changed_by=buyer,
            remarks="Confirmed and paid."
        )

        self.stdout.write("Orders and delivery status events seeded.")

        # 7. Seed Support Tickets
        SupportTicket.objects.create(
            user=buyer,
            subject="Delivery delay",
            message="My order is taking longer than expected. Can you please check?",
            status="open"
        )
        SupportTicket.objects.create(
            user=provider,
            subject="Payment question",
            message="When will the last payment be disbursed?",
            status="resolved",
            admin_response="We disburse payments every Friday. Yours is scheduled for this week."
        )
        self.stdout.write("Support tickets seeded.")

        # 8. Seed Recommendations
        Recommendation.objects.create(
            buyer=buyer,
            preferred_crop="Tomato",
            soil_type="Loamy",
            area_acres=Decimal("1.50"),
            recommended_fertilizer=fertilizer,
            recommended_quantity_kg=Decimal("15.00"),
            reason="EcoGro Compost is highly recommended for growing tomatoes in loamy soils."
        )
        self.stdout.write("Recommendations seeded.")

        # 9. Seed Leaves
        Leave.objects.create(
            worker=driver,
            start_date=timezone.now().date() + timezone.timedelta(days=10),
            end_date=timezone.now().date() + timezone.timedelta(days=15),
            reason="Family vacation",
            status="pending"
        )
        self.stdout.write("Leaves seeded.")

        # 10. Seed Notifications
        Notification.objects.create(
            recipient=provider,
            notification_type="new_waste",
            title="Waste Submitted",
            message="Your waste request has been submitted successfully.",
            related_object_type="PickupTask",
            related_object_id=pickup_pending.id
        )
        Notification.objects.create(
            recipient=driver,
            notification_type="worker_assigned",
            title="Pickup Assigned",
            message="You have been assigned as driver for a new pickup.",
            related_object_type="PickupTask",
            related_object_id=pickup_assigned.id
        )
        Notification.objects.create(
            recipient=admin,
            notification_type="support_ticket_created",
            title="New Support Ticket",
            message="A new support ticket has been submitted by Demo Buyer.",
            related_object_type="SupportTicket"
        )

        self.stdout.write("Notifications seeded.")
        self.stdout.write(self.style.SUCCESS("Demo database successfully seeded!"))
