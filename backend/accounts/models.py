from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models
from django.utils import timezone


# ─────────────────────────────────────────────────────────────────────────────
# User & Manager
# ─────────────────────────────────────────────────────────────────────────────

class UserManager(BaseUserManager):
    """
    Custom manager for User model where email is the unique identifier
    for authentication instead of usernames.
    """
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("The Email field must be set")
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('role', 'admin')

        if extra_fields.get('is_staff') is not True:
            raise ValueError("Superuser must have is_staff=True.")
        if extra_fields.get('is_superuser') is not True:
            raise ValueError("Superuser must have is_superuser=True.")

        return self.create_user(email, password, **extra_fields)


class User(AbstractUser):
    """
    Custom User model extending AbstractUser to support email-based authentication
    and role-based authorization for the Vegetable Waste system.
    """
    username = None  # Remove username field
    email = models.EmailField(unique=True)

    ROLE_CHOICES = [
        ('admin', 'Admin'),
        ('provider', 'Waste Provider'),
        ('buyer', 'Buyer'),
        ('worker', 'Worker'),
        ('fertilizer_manager', 'Fertilizer Manager'),
    ]

    SUB_ROLE_CHOICES = [
        ('driver', 'Driver'),
        ('helper', 'Helper'),
    ]

    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='buyer')
    sub_role = models.CharField(max_length=20, choices=SUB_ROLE_CHOICES, blank=True, null=True)
    name = models.CharField(max_length=255, blank=True)
    phone = models.CharField(max_length=15, blank=True, null=True)
    address = models.TextField(blank=True, null=True)
    is_available = models.BooleanField(default=True, help_text="Availability status of the worker")

    objects = UserManager()

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = []

    def __str__(self):
        return f"{self.email} ({self.role})"


# ─────────────────────────────────────────────────────────────────────────────
# Vegetable Prices
# ─────────────────────────────────────────────────────────────────────────────

class VegetablePrice(models.Model):
    """
    Model representing vegetable items and their current price per kg.
    """
    name = models.CharField(max_length=100, unique=True)
    price_per_kg = models.DecimalField(max_digits=10, decimal_places=2)
    waste_price_per_kg = models.DecimalField(
        max_digits=10, decimal_places=2, blank=True, null=True
    )
    updated_at = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        from decimal import Decimal, ROUND_HALF_UP
        if self.price_per_kg is not None:
            # 12.5% of market price
            self.waste_price_per_kg = (Decimal(str(self.price_per_kg)) * Decimal('0.125')).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.name} - {self.price_per_kg}/kg"


# ─────────────────────────────────────────────────────────────────────────────
# Pickup Task
# ─────────────────────────────────────────────────────────────────────────────

class PickupTask(models.Model):
    """
    Model representing a waste pickup request/task.
    Can be assigned to a Driver worker and a Helper worker.
    """
    STATUS_CHOICES = [
        ('pending',     'Pending Assignment'),
        ('assigned',    'Assigned'),
        ('in_progress', 'In Progress'),
        ('completed',   'Completed'),
        ('cancelled',   'Cancelled'),
    ]

    provider = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='provider_pickups',
        limit_choices_to={'role': 'provider'}
    )
    driver = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        related_name='driver_pickups',
        limit_choices_to={'role': 'worker', 'sub_role': 'driver'},
        null=True, blank=True
    )
    helper = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        related_name='helper_pickups',
        limit_choices_to={'role': 'worker', 'sub_role': 'helper'},
        null=True, blank=True
    )
    provider_confirmed = models.BooleanField(
        default=False,
        help_text="Provider has confirmed the assigned workers and approved the pickup"
    )
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    waste_type = models.CharField(max_length=100, default='Vegetable Waste')
    estimated_quantity = models.DecimalField(max_digits=10, decimal_places=2, help_text="Estimated quantity in kg")
    actual_quantity_collected = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True, help_text="Actual quantity collected in kg"
    )
    description = models.TextField(blank=True, null=True)
    is_converted = models.BooleanField(default=False, help_text="Has this waste been converted to fertilizer?")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    assigned_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    def save(self, *args, **kwargs):
        # Auto-update status to assigned when driver and helper are both specified
        if self.status == 'pending' and self.driver and self.helper:
            self.status = 'assigned'
            if not self.assigned_at:
                self.assigned_at = timezone.now()

        # Auto-update completed_at when status is marked completed
        if self.status == 'completed' and not self.completed_at:
            self.completed_at = timezone.now()

        super().save(*args, **kwargs)

    def __str__(self):
        return f"Pickup #{self.id} - {self.provider.email} ({self.status})"


class PickupTaskItem(models.Model):
    """
    Model representing individual waste items (name and quantity) within a PickupTask.
    """
    pickup_task = models.ForeignKey(
        PickupTask,
        on_delete=models.CASCADE,
        related_name='items'
    )
    waste_name = models.CharField(max_length=100)
    estimated_quantity = models.DecimalField(max_digits=10, decimal_places=2, help_text="Estimated quantity in kg")
    actual_quantity_collected = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True, help_text="Actual quantity collected in kg"
    )

    def __str__(self):
        return f"{self.waste_name} ({self.estimated_quantity}kg) in Pickup #{self.pickup_task.id}"


# ─────────────────────────────────────────────────────────────────────────────
# Waste Verification & Dispute  (Phase 2)
# ─────────────────────────────────────────────────────────────────────────────

class WasteVerification(models.Model):
    """
    Submitted by the Helper after waste is collected.
    Records actual quantities and any discrepancy reason.
    Automatically creates a WasteDispute when quantities differ.
    """
    pickup_task = models.OneToOneField(
        PickupTask,
        on_delete=models.CASCADE,
        related_name='verification'
    )
    helper = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name='verifications',
        limit_choices_to={'role': 'worker', 'sub_role': 'helper'}
    )
    estimated_quantity = models.DecimalField(max_digits=10, decimal_places=2)
    actual_quantity = models.DecimalField(max_digits=10, decimal_places=2)
    difference_reason = models.TextField(blank=True)
    evidence = models.FileField(upload_to='verification_evidence/', blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Verification for Pickup #{self.pickup_task_id} by {self.helper.email}"


class WasteVerificationItem(models.Model):
    """
    Per-item verification detail within a WasteVerification.
    """
    verification = models.ForeignKey(
        WasteVerification,
        on_delete=models.CASCADE,
        related_name='items'
    )
    pickup_task_item = models.ForeignKey(
        PickupTaskItem,
        on_delete=models.CASCADE,
        related_name='verification_items'
    )
    actual_quantity = models.DecimalField(max_digits=10, decimal_places=2)
    difference_reason = models.TextField(blank=True)

    def __str__(self):
        return f"VerificationItem for PickupTaskItem #{self.pickup_task_item_id}"


class WasteDispute(models.Model):
    """
    Created automatically when a verification shows a quantity difference.
    Provider can accept or dispute; Admin resolves disputed cases.
    """
    STATUS_CHOICES = [
        ('awaiting_provider', 'Awaiting Provider'),
        ('accepted',          'Accepted by Provider'),
        ('disputed',          'Disputed by Provider'),
        ('resolved',          'Resolved by Admin'),
    ]

    verification = models.OneToOneField(
        WasteVerification,
        on_delete=models.CASCADE,
        related_name='dispute'
    )
    provider = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name='waste_disputes'
    )
    status = models.CharField(max_length=30, choices=STATUS_CHOICES, default='awaiting_provider')
    provider_reason = models.TextField(blank=True)
    admin_resolution = models.TextField(blank=True)
    resolved_by = models.ForeignKey(
        User,
        null=True, blank=True,
        on_delete=models.PROTECT,
        related_name='resolved_disputes'
    )
    resolved_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Dispute #{self.id} for Pickup #{self.verification.pickup_task_id} ({self.status})"


# ─────────────────────────────────────────────────────────────────────────────
# Order
# ─────────────────────────────────────────────────────────────────────────────

class Order(models.Model):
    """
    Model representing an order placed by a Buyer to purchase processed organic fertilizer.
    """
    STATUS_CHOICES = [
        ('pending',    'Pending'),
        ('confirmed',  'Confirmed'),
        ('processing', 'Processing'),
        ('completed',  'Completed'),
        ('cancelled',  'Cancelled'),
    ]

    DELIVERY_STATUS_CHOICES = [
        ('pending',          'Pending'),
        ('assigned',         'Driver Assigned'),
        ('out_for_delivery', 'Out for Delivery'),
        ('delivered',        'Delivered'),
        ('cancelled',        'Cancelled'),
    ]

    PAYMENT_STATUS_CHOICES = [
        ('pending',  'Pending'),
        ('paid',     'Paid'),
        ('failed',   'Failed'),
        ('refunded', 'Refunded'),
    ]

    buyer = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='buyer_orders',
        limit_choices_to={'role': 'buyer'}
    )
    fertilizer = models.ForeignKey(
        'FertilizerStock',
        on_delete=models.CASCADE,
        related_name='orders',
        null=True, blank=True
    )
    quantity = models.DecimalField(max_digits=10, decimal_places=2, help_text="Quantity in kg")
    total_price = models.DecimalField(max_digits=10, decimal_places=2, blank=True)
    delivery_address = models.TextField(blank=True, null=True)

    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    delivery_status = models.CharField(max_length=20, choices=DELIVERY_STATUS_CHOICES, default='pending')
    delivery_driver = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        related_name='driver_deliveries',
        limit_choices_to={'role': 'worker', 'sub_role': 'driver'},
        null=True, blank=True
    )

    # Payment fields (Phase 4)
    payment_method = models.CharField(max_length=30, default='cash_on_delivery')
    payment_status = models.CharField(max_length=20, choices=PAYMENT_STATUS_CHOICES, default='pending')
    payment_reference = models.CharField(max_length=100, blank=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    cancel_reason = models.TextField(blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    confirmed_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        # Auto-calculate total price based on quantity and fertilizer price
        if not self.total_price and self.fertilizer:
            self.total_price = self.quantity * self.fertilizer.price_per_kg

        # Deduct or return stock based on order creations and status updates
        if self.pk:
            old_instance = Order.objects.get(pk=self.pk)
            # If status changed to cancelled, refund the stock
            if self.status == 'cancelled' and old_instance.status != 'cancelled' and self.fertilizer:
                self.fertilizer.quantity_kg += self.quantity
                self.fertilizer.save()
            # If status changed from cancelled to non-cancelled, deduct stock again
            elif self.status != 'cancelled' and old_instance.status == 'cancelled' and self.fertilizer:
                self.fertilizer.quantity_kg -= self.quantity
                self.fertilizer.save()
        else:
            # New order creation: deduct stock
            if self.fertilizer:
                self.fertilizer.quantity_kg -= self.quantity
                self.fertilizer.save()

        super().save(*args, **kwargs)

    def __str__(self):
        return f"Order #{self.id} - {self.buyer.email} ({self.status})"


# ─────────────────────────────────────────────────────────────────────────────
# Provider Payment
# ─────────────────────────────────────────────────────────────────────────────

class ProviderPayment(models.Model):
    """
    Model representing salary / payments given to Waste Providers by the Admin.
    Extended with batch-contribution linkage for automatic wage distribution (Phase 5).
    """
    STATUS_CHOICES = [
        ('pending',  'Pending'),
        ('eligible', 'Eligible'),
        ('paid',     'Paid'),
        ('cancelled','Cancelled'),
    ]

    provider = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='provider_payments',
        limit_choices_to={'role': 'provider'}
    )
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    notes = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    # Phase 5 — wage distribution linkage (all nullable for backward compat)
    order = models.ForeignKey('Order', null=True, blank=True, on_delete=models.SET_NULL, related_name='provider_wages')
    pickup_task = models.ForeignKey('PickupTask', null=True, blank=True, on_delete=models.SET_NULL, related_name='payments', help_text="The completed pickup task this payment is for")
    verified_quantity_kg = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    contribution_value = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    contribution_percentage = models.DecimalField(max_digits=6, decimal_places=4, null=True, blank=True)
    distributable_pool = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    transaction_reference = models.CharField(max_length=100, blank=True)
    eligible_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']
        unique_together = ('provider', 'order')

    def save(self, *args, **kwargs):
        if self.status == 'paid' and not self.paid_at:
            self.paid_at = timezone.now()
        elif self.status == 'pending':
            self.paid_at = None
        super().save(*args, **kwargs)

    def __str__(self):
        return f"Payment of {self.amount} to {self.provider.email} ({self.status})"


# ─────────────────────────────────────────────────────────────────────────────
# Fertilizer Stock
# ─────────────────────────────────────────────────────────────────────────────

class FertilizerStock(models.Model):
    """
    Model representing fertilizer stock quantities and prices.
    Managed by Admin and Fertilizer Manager.
    Extended with rich product fields (Phase 6).
    """
    name = models.CharField(max_length=100, unique=True)
    quantity_kg = models.DecimalField(max_digits=10, decimal_places=2, help_text="Quantity in kg")
    price_per_kg = models.DecimalField(max_digits=10, decimal_places=2, help_text="Price per kg")
    updated_at = models.DateTimeField(auto_now=True)

    # Phase 6 — rich product fields (all optional / nullable for compat)
    slug = models.SlugField(max_length=120, unique=True, blank=True)
    description = models.TextField(blank=True)
    category = models.CharField(max_length=100, blank=True)
    crop_suitability = models.CharField(max_length=255, blank=True)
    usage_instructions = models.TextField(blank=True)
    nutrient_summary = models.TextField(blank=True)
    image = models.ImageField(upload_to='fertilizer_images/', blank=True, null=True)
    is_available = models.BooleanField(default=True)
    rating_average = models.DecimalField(max_digits=3, decimal_places=2, default=0)
    review_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True, null=True, blank=True)

    def __str__(self):
        return f"{self.name} - {self.quantity_kg}kg available"

    def update_rating(self):
        """Recalculate rating_average and review_count from related reviews."""
        reviews = self.reviews.all()
        self.review_count = reviews.count()
        if self.review_count:
            self.rating_average = sum(r.rating for r in reviews) / self.review_count
        else:
            self.rating_average = 0
        self.save(update_fields=['rating_average', 'review_count'])


class FertilizerReview(models.Model):
    """
    Buyer review for a FertilizerStock product (Phase 6).
    Allowed only after a completed order of the same fertilizer.
    """
    fertilizer = models.ForeignKey(FertilizerStock, on_delete=models.CASCADE, related_name='reviews')
    buyer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='fertilizer_reviews')
    rating = models.PositiveSmallIntegerField(help_text="Rating from 1 to 5")
    comment = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('fertilizer', 'buyer')

    def __str__(self):
        return f"Review by {self.buyer.email} for {self.fertilizer.name} ({self.rating}/5)"


# ─────────────────────────────────────────────────────────────────────────────
# Waste → Fertilizer Batch  (updated Phase 3)
# ─────────────────────────────────────────────────────────────────────────────

class WasteToFertilizerBatch(models.Model):
    """
    Represents a fertilizer production batch.
    Can include multiple pickup task contributions (Phase 3).
    Legacy single-pickup_task FK kept nullable for migration compatibility.
    """
    STATUS_CHOICES = [
        ('processing', 'Processing'),
        ('ready',      'Ready'),
        ('completed',  'Completed'),
        ('cancelled',  'Cancelled'),
    ]

    # Legacy FK kept nullable — new batches use BatchContribution
    pickup_task = models.ForeignKey(
        PickupTask,
        on_delete=models.CASCADE,
        related_name='fertilizer_batches',
        null=True, blank=True
    )
    fertilizer_stock = models.ForeignKey(
        FertilizerStock,
        on_delete=models.PROTECT,
        related_name='batches'
    )
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='processing')
    waste_processed_kg = models.DecimalField(max_digits=12, decimal_places=2, default=0, help_text="Quantity of waste processed in kg")
    fertilizer_produced_kg = models.DecimalField(max_digits=12, decimal_places=2, default=0, help_text="Quantity of fertilizer produced in kg")
    processed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, null=True, blank=True)

    def __str__(self):
        return f"Batch #{self.id} - {self.fertilizer_stock.name} ({self.fertilizer_produced_kg}kg)"


class BatchContribution(models.Model):
    """
    Links a single verified PickupTask to a WasteToFertilizerBatch (Phase 3).
    OneToOne on pickup_task prevents a pickup being added to two batches.
    """
    batch = models.ForeignKey(
        WasteToFertilizerBatch,
        on_delete=models.CASCADE,
        related_name='contributions'
    )
    pickup_task = models.OneToOneField(
        PickupTask,
        on_delete=models.PROTECT,
        related_name='batch_contribution'
    )
    provider = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name='batch_contributions'
    )
    verified_quantity_kg = models.DecimalField(max_digits=12, decimal_places=2)
    contribution_value = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    def __str__(self):
        return f"Contribution Pickup #{self.pickup_task_id} → Batch #{self.batch_id} ({self.verified_quantity_kg}kg)"


# ─────────────────────────────────────────────────────────────────────────────
# Delivery Status Events  (Phase 4)
# ─────────────────────────────────────────────────────────────────────────────

class DeliveryStatusEvent(models.Model):
    """
    Audit log of every delivery status change on an Order.
    """
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='delivery_events')
    status = models.CharField(max_length=30)
    changed_by = models.ForeignKey(User, on_delete=models.PROTECT, related_name='delivery_events_changed')
    remarks = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"DeliveryEvent Order #{self.order_id}: {self.status}"


# ─────────────────────────────────────────────────────────────────────────────
# Support Tickets
# ─────────────────────────────────────────────────────────────────────────────

class SupportTicket(models.Model):
    """
    Model representing support tickets submitted by users (buyers or providers).
    """
    STATUS_CHOICES = [
        ('open',        'Open'),
        ('in_progress', 'In Progress'),
        ('resolved',    'Resolved'),
        ('closed',      'Closed'),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='support_tickets')
    subject = models.CharField(max_length=255)
    message = models.TextField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='open')
    admin_response = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Ticket #{self.id} - {self.subject} ({self.status})"


# ─────────────────────────────────────────────────────────────────────────────
# Leaves
# ─────────────────────────────────────────────────────────────────────────────

class Leave(models.Model):
    """
    Model representing leave applications submitted by workers.
    """
    STATUS_CHOICES = [
        ('pending',  'Pending Approval'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
    ]

    worker = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        limit_choices_to={'role': 'worker'},
        related_name='leaves'
    )
    start_date = models.DateField()
    end_date = models.DateField()
    reason = models.TextField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.worker.email} Leave ({self.start_date} to {self.end_date}) - {self.status}"


# ─────────────────────────────────────────────────────────────────────────────
# Recommendations  (Phase 7)
# ─────────────────────────────────────────────────────────────────────────────

class Recommendation(models.Model):
    """
    Buyer fertilizer recommendation based on crop/soil preferences.
    Result is persisted after rule-engine computation.
    """
    buyer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='recommendations')
    preferred_crop = models.CharField(max_length=100)
    soil_type = models.CharField(max_length=100)
    area_acres = models.DecimalField(max_digits=8, decimal_places=2)
    recommended_fertilizer = models.ForeignKey(
        FertilizerStock, on_delete=models.SET_NULL, null=True, blank=True, related_name='recommendations'
    )
    recommended_quantity_kg = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    reason = models.TextField(blank=True)
    suggested_fertilizer_name = models.CharField(max_length=150, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Recommendation #{self.id} for {self.buyer.email} ({self.preferred_crop})"


class FertilizerStockRequest(models.Model):
    STATUS_CHOICES = [
        ("requested", "Requested"),
        ("reviewing", "Reviewing"),
        ("available", "Available"),
        ("rejected", "Rejected"),
    ]

    buyer = models.ForeignKey(User, on_delete=models.CASCADE)
    recommendation = models.OneToOneField(
        Recommendation,
        on_delete=models.CASCADE,
        related_name="stock_request",
    )
    fertilizer_name = models.CharField(max_length=150)
    preferred_crop = models.CharField(max_length=150)
    soil_type = models.CharField(max_length=100)
    area_acres = models.DecimalField(max_digits=10, decimal_places=2)
    requested_quantity_kg = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="requested")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"StockRequest #{self.id} for {self.fertilizer_name} ({self.status})"



# ─────────────────────────────────────────────────────────────────────────────
# Facility Settings  (Phase 7)
# ─────────────────────────────────────────────────────────────────────────────

class FacilitySettings(models.Model):
    """
    One settings record per Fertilizer Manager / facility.
    Stores operational parameters for the fertilizer processing facility.
    """
    manager = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name='facility_settings',
        limit_choices_to={'role': 'fertilizer_manager'}
    )
    facility_name = models.CharField(max_length=255, blank=True)
    address = models.TextField(blank=True)
    phone = models.CharField(max_length=20, blank=True)
    operating_hours = models.CharField(max_length=100, blank=True)
    daily_processing_capacity_kg = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    conversion_ratio = models.DecimalField(
        max_digits=5, decimal_places=4, default=0.5,
        help_text="Ratio of fertilizer produced per kg of waste (e.g. 0.5 = 50%)"
    )
    is_accepting_waste = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"FacilitySettings for {self.manager.email}"


# ─────────────────────────────────────────────────────────────────────────────
# Notifications  (expanded Phase 2)
# ─────────────────────────────────────────────────────────────────────────────

class Notification(models.Model):
    """
    In-app notifications for all workflow events.
    Uses generic object linking (related_object_type / related_object_id)
    in addition to the legacy pickup_task FK for backward compatibility.
    """
    TYPE_CHOICES = [
        # Existing (preserved)
        ('new_waste',               'New Waste Submitted'),
        ('worker_assigned',         'Workers Assigned to Pickup'),
        ('pickup_confirmed',        'Pickup Confirmed by Provider'),
        ('waste_converted',         'Waste Converted to Fertilizer'),
        # Phase 1
        ('worker_approved',         'Worker Account Approved'),
        ('worker_rejected',         'Worker Account Rejected'),
        # Phase 2
        ('verification_completed',  'Verification Completed — Matched'),
        ('verification_difference', 'Verification Completed — Difference'),
        ('provider_accepted',       'Provider Accepted Verification'),
        ('provider_disputed',       'Provider Disputed Verification'),
        ('dispute_resolved',        'Dispute Resolved by Admin'),
        # Phase 4
        ('order_placed',            'Order Placed'),
        ('order_cancelled',         'Order Cancelled'),
        ('delivery_driver_assigned','Delivery Driver Assigned'),
        ('delivery_status_changed', 'Delivery Status Changed'),
        ('delivery_confirmed',      'Delivery Confirmed by Buyer'),
        ('cod_completed',           'COD Payment Completed'),
        # Phase 5
        ('provider_payment_created','Provider Payment Created'),
        ('provider_payment_paid',   'Provider Payment Marked Paid'),
        # Phase 8
        ('support_ticket_created',  'Support Ticket Created'),
        ('support_ticket_responded','Support Ticket Responded'),
        # Phase 9
        ('fertilizer_stock_requested', 'Buyer Requested Fertilizer Stock'),
        ('fertilizer_stock_request_updated', 'Fertilizer Stock Request Updated'),
    ]

    recipient = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notifications')
    # Legacy FK — nullable so generic events not tied to a pickup still work
    pickup_task = models.ForeignKey(
        PickupTask, on_delete=models.CASCADE,
        related_name='notifications', null=True, blank=True
    )
    notification_type = models.CharField(max_length=40, choices=TYPE_CHOICES)
    title = models.CharField(max_length=255, blank=True)
    message = models.TextField()
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    # Generic object link
    related_object_type = models.CharField(max_length=50, blank=True)
    related_object_id = models.PositiveIntegerField(null=True, blank=True)
    action_url = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Notification [{self.notification_type}] → {self.recipient.email}"

    @property
    def pickup_task_id_compat(self):
        """Backward-compatible pickup_task_id for serializer."""
        return self.pickup_task_id
