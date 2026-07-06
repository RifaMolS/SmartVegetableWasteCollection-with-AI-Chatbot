from django import forms
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import User, VegetablePrice, PickupTask, PickupTaskItem, Order, ProviderPayment, FertilizerStock, WasteToFertilizerBatch, SupportTicket, Leave, Recommendation, FertilizerStockRequest

class UserAdmin(BaseUserAdmin):
    """
    Custom UserAdmin configuration to register the custom User model
    properly in the Django Admin interface.
    """
    # The fields displayed when editing a user details page
    fieldsets = (
        (None, {'fields': ('email', 'password')}),
        ('Personal Info', {'fields': ('name', 'phone', 'address')}),
        ('Role Configuration', {'fields': ('role', 'sub_role', 'is_available')}),
        ('Permissions', {
            'fields': ('is_active', 'is_staff', 'is_superuser', 'groups', 'user_permissions'),
        }),
        ('Important Dates', {'fields': ('last_login', 'date_joined')}),
    )
    
    # The fields displayed when creating a new user through the admin interface
    add_fieldsets = (
        (None, {
            'classes': ('wide',),
            'fields': ('email', 'password', 'name', 'phone', 'address', 'role', 'sub_role', 'is_available', 'is_active', 'is_staff', 'is_superuser'),
        }),
    )

    list_display = ('email', 'name', 'role', 'sub_role', 'is_available', 'is_staff', 'is_superuser')
    list_filter = ('role', 'sub_role', 'is_available', 'is_staff', 'is_superuser', 'is_active')
    search_fields = ('email', 'name', 'phone')
    ordering = ('email',)

    class Media:
        js = ('js/admin_role_toggle.js',)

admin.site.register(User, UserAdmin)

@admin.register(VegetablePrice)
class VegetablePriceAdmin(admin.ModelAdmin):
    list_display = ('name', 'price_per_kg', 'waste_price_per_kg', 'updated_at')
    search_fields = ('name',)
    ordering = ('name',)
    readonly_fields = ('waste_price_per_kg',)

    def waste_price_per_kg(self, obj):
        if obj.price_per_kg is not None:
            return f"Rs {obj.price_per_kg / 2:.2f}"
        return "-"
    waste_price_per_kg.short_description = "Waste Price/kg (50%)"


class PickupTaskItemInline(admin.TabularInline):
    model = PickupTaskItem
    extra = 1
    fields = ('waste_name', 'estimated_quantity', 'actual_quantity_collected', 'waste_price_per_kg', 'estimated_price', 'actual_price')
    readonly_fields = ('waste_price_per_kg', 'estimated_price', 'actual_price')

    def waste_price_per_kg(self, obj):
        if not obj or not obj.pk:
            return "-"
        from .serializers import PickupTaskItemSerializer
        serializer = PickupTaskItemSerializer(obj)
        price = serializer.get_waste_price_per_kg(obj)
        return f"Rs {price:.2f}" if price is not None else "-"
    waste_price_per_kg.short_description = "Waste Price/kg"

    def estimated_price(self, obj):
        if not obj or not obj.pk:
            return "-"
        from .serializers import PickupTaskItemSerializer
        serializer = PickupTaskItemSerializer(obj)
        price = serializer.get_estimated_price(obj)
        return f"Rs {price:.2f}" if price is not None else "-"
    estimated_price.short_description = "Est. Price"

    def actual_price(self, obj):
        if not obj or not obj.pk:
            return "-"
        from .serializers import PickupTaskItemSerializer
        serializer = PickupTaskItemSerializer(obj)
        price = serializer.get_actual_price(obj)
        return f"Rs {price:.2f}" if price is not None else "-"
    actual_price.short_description = "Actual Price"


@admin.register(PickupTask)
class PickupTaskAdmin(admin.ModelAdmin):
    list_display = (
        'id', 'provider', 'driver', 'helper', 
        'status', 'waste_type', 'estimated_quantity', 
        'actual_quantity_collected', 'total_estimated_price', 'total_actual_price', 'created_at'
    )
    list_filter = ('status', 'waste_type', 'driver', 'helper')
    search_fields = ('provider__email', 'provider__name', 'driver__email', 'helper__email')
    ordering = ('-created_at',)
    inlines = [PickupTaskItemInline]
    readonly_fields = ('total_estimated_price', 'total_actual_price')
    actions = ['generate_provider_payment']

    @admin.action(description="Generate provider wage/payment for completed tasks")
    def generate_provider_payment(self, request, queryset):
        created_count = 0
        already_paid_count = 0
        not_completed_count = 0
        
        for task in queryset:
            if task.status != 'completed':
                not_completed_count += 1
                continue
            
            # Check if we already created a payment for this task
            if ProviderPayment.objects.filter(pickup_task=task).exists() or ProviderPayment.objects.filter(notes__contains=f"Pickup #{task.id}").exists():
                already_paid_count += 1
                continue
                
            from .serializers import PickupTaskSerializer
            serializer = PickupTaskSerializer(task)
            actual_price = serializer.get_actual_price(task)
            
            if actual_price is None or actual_price <= 0:
                actual_price = serializer.get_estimated_price(task)
            
            if actual_price and actual_price > 0:
                ProviderPayment.objects.create(
                    provider=task.provider,
                    pickup_task=task,
                    amount=actual_price,
                    status='pending',
                    notes=f"Salary/wage payment automatically generated for completed Pickup #{task.id}"
                )
                created_count += 1
            else:
                not_completed_count += 1
                
        self.message_user(
            request,
            f"Successfully generated {created_count} provider payment(s). "
            f"({already_paid_count} already paid, {not_completed_count} skipped because task is not completed or has no price)."
        )
    
    def total_estimated_price(self, obj):
        if not obj or not obj.pk:
            return "-"
        from .serializers import PickupTaskSerializer
        serializer = PickupTaskSerializer(obj)
        price = serializer.get_estimated_price(obj)
        return f"Rs {price:.2f}" if price is not None else "-"
    total_estimated_price.short_description = "Total Est. Price"

    def total_actual_price(self, obj):
        if not obj or not obj.pk:
            return "-"
        from .serializers import PickupTaskSerializer
        serializer = PickupTaskSerializer(obj)
        price = serializer.get_actual_price(obj)
        return f"Rs {price:.2f}" if price is not None else "-"
    total_actual_price.short_description = "Total Actual Price"
    
    def formfield_for_foreignkey(self, db_field, request, **kwargs):
        if db_field.name == "driver":
            kwargs["queryset"] = User.objects.filter(role='worker', sub_role='driver')
        if db_field.name == "helper":
            kwargs["queryset"] = User.objects.filter(role='worker', sub_role='helper')
        if db_field.name == "provider":
            kwargs["queryset"] = User.objects.filter(role='provider')
        return super().formfield_for_foreignkey(db_field, request, **kwargs)


@admin.register(PickupTaskItem)
class PickupTaskItemAdmin(admin.ModelAdmin):
    list_display = ('id', 'pickup_task', 'waste_name', 'estimated_quantity', 'actual_quantity_collected', 'waste_price_per_kg', 'estimated_price', 'actual_price')
    search_fields = ('waste_name', 'pickup_task__provider__email')
    readonly_fields = ('waste_price_per_kg', 'estimated_price', 'actual_price')

    def waste_price_per_kg(self, obj):
        if not obj or not obj.pk:
            return "-"
        from .serializers import PickupTaskItemSerializer
        serializer = PickupTaskItemSerializer(obj)
        price = serializer.get_waste_price_per_kg(obj)
        return f"Rs {price:.2f}" if price is not None else "-"
    waste_price_per_kg.short_description = "Waste Price/kg"

    def estimated_price(self, obj):
        if not obj or not obj.pk:
            return "-"
        from .serializers import PickupTaskItemSerializer
        serializer = PickupTaskItemSerializer(obj)
        price = serializer.get_estimated_price(obj)
        return f"Rs {price:.2f}" if price is not None else "-"
    estimated_price.short_description = "Est. Price"

    def actual_price(self, obj):
        if not obj or not obj.pk:
            return "-"
        from .serializers import PickupTaskItemSerializer
        serializer = PickupTaskItemSerializer(obj)
        price = serializer.get_actual_price(obj)
        return f"Rs {price:.2f}" if price is not None else "-"
    actual_price.short_description = "Actual Price"



@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ('id', 'buyer', 'fertilizer', 'quantity', 'total_price', 'status', 'delivery_status', 'delivery_driver', 'created_at')
    list_filter = ('status', 'delivery_status', 'fertilizer', 'delivery_driver')
    search_fields = ('buyer__email', 'buyer__name', 'fertilizer__name', 'delivery_driver__email')
    readonly_fields = ('total_price',)
    ordering = ('-created_at',)

    def formfield_for_foreignkey(self, db_field, request, **kwargs):
        if db_field.name == "buyer":
            kwargs["queryset"] = User.objects.filter(role='buyer')
        if db_field.name == "delivery_driver":
            kwargs["queryset"] = User.objects.filter(role='worker', sub_role='driver')
        return super().formfield_for_foreignkey(db_field, request, **kwargs)


class ProviderPaymentForm(forms.ModelForm):
    class Meta:
        model = ProviderPayment
        fields = '__all__'

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields['provider'].required = False
        self.fields['amount'].required = False

    def clean(self):
        cleaned_data = super().clean()
        pickup_task = cleaned_data.get('pickup_task')
        provider = cleaned_data.get('provider')
        amount = cleaned_data.get('amount')

        if not pickup_task:
            if not provider:
                self.add_error('provider', 'Provider is required when no pickup task is selected.')
            if not amount:
                self.add_error('amount', 'Amount is required when no pickup task is selected.')
        else:
            if pickup_task.status != 'completed':
                self.add_error('pickup_task', f"Pickup task #{pickup_task.id} is not completed yet.")
        return cleaned_data


@admin.register(ProviderPayment)
class ProviderPaymentAdmin(admin.ModelAdmin):
    form = ProviderPaymentForm
    list_display = ('id', 'provider', 'pickup_task', 'amount', 'status', 'created_at', 'paid_at')
    list_filter = ('status', 'provider')
    search_fields = ('provider__email', 'provider__name', 'notes')
    readonly_fields = ('paid_at',)
    ordering = ('-created_at',)

    def formfield_for_foreignkey(self, db_field, request, **kwargs):
        if db_field.name == "provider":
            kwargs["queryset"] = User.objects.filter(role='provider')
        elif db_field.name == "pickup_task":
            kwargs["queryset"] = PickupTask.objects.filter(status='completed').order_by('-created_at')
        return super().formfield_for_foreignkey(db_field, request, **kwargs)

    def save_model(self, request, obj, form, change):
        if obj.pickup_task and not change:
            # Auto-populate provider
            obj.provider = obj.pickup_task.provider
            
            # Calculate actual price
            from .serializers import PickupTaskSerializer
            serializer = PickupTaskSerializer(obj.pickup_task)
            actual_price = serializer.get_actual_price(obj.pickup_task)
            if actual_price is None or actual_price <= 0:
                actual_price = serializer.get_estimated_price(obj.pickup_task)
            
            obj.amount = actual_price
            
            if not obj.notes:
                obj.notes = f"Salary/wage payment automatically populated for completed Pickup #{obj.pickup_task.id} ({obj.pickup_task.actual_quantity_collected or obj.pickup_task.estimated_quantity} kg)"
        super().save_model(request, obj, form, change)


@admin.register(FertilizerStock)
class FertilizerStockAdmin(admin.ModelAdmin):
    list_display = ('name', 'quantity_kg', 'price_per_kg', 'updated_at')
    search_fields = ('name',)
    ordering = ('name',)


@admin.register(WasteToFertilizerBatch)
class WasteToFertilizerBatchAdmin(admin.ModelAdmin):
    list_display = ('id', 'pickup_task', 'fertilizer_stock', 'waste_processed_kg', 'fertilizer_produced_kg', 'processed_at')
    list_filter = ('fertilizer_stock', 'processed_at')
    readonly_fields = ('processed_at',)


@admin.register(SupportTicket)
class SupportTicketAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'subject', 'status', 'created_at', 'updated_at')
    list_filter = ('status', 'created_at')
    search_fields = ('user__email', 'subject', 'message')
    readonly_fields = ('created_at', 'updated_at')


@admin.register(Leave)
class LeaveAdmin(admin.ModelAdmin):
    list_display = ('id', 'worker', 'start_date', 'end_date', 'status', 'created_at')
    list_filter = ('status', 'start_date', 'end_date')
    search_fields = ('worker__email', 'worker__name', 'reason')
    ordering = ('-created_at',)

    def formfield_for_foreignkey(self, db_field, request, **kwargs):
        if db_field.name == "worker":
            kwargs["queryset"] = User.objects.filter(role='worker')
        return super().formfield_for_foreignkey(db_field, request, **kwargs)


@admin.register(Recommendation)
class RecommendationAdmin(admin.ModelAdmin):
    list_display = ('id', 'buyer', 'preferred_crop', 'soil_type', 'area_acres', 'suggested_fertilizer_name', 'recommended_quantity_kg', 'created_at')
    list_filter = ('soil_type', 'preferred_crop')
    search_fields = ('buyer__email', 'suggested_fertilizer_name')
    ordering = ('-created_at',)


@admin.register(FertilizerStockRequest)
class FertilizerStockRequestAdmin(admin.ModelAdmin):
    list_display = ('id', 'buyer', 'fertilizer_name', 'requested_quantity_kg', 'status', 'created_at')
    list_filter = ('status', 'fertilizer_name')
    search_fields = ('buyer__email', 'fertilizer_name')
    ordering = ('-created_at',)

