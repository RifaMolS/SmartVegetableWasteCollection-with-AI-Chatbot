from rest_framework import serializers
from django.contrib.auth import get_user_model
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework.validators import UniqueValidator
from rest_framework.exceptions import AuthenticationFailed
from decimal import Decimal

User = get_user_model()
from .models import (
    VegetablePrice, PickupTask, PickupTaskItem, Order, ProviderPayment,
    FertilizerStock, FertilizerReview, WasteToFertilizerBatch, BatchContribution,
    SupportTicket, Leave, Notification,
    WasteVerification, WasteVerificationItem, WasteDispute,
    DeliveryStatusEvent, Recommendation, FacilitySettings, FertilizerStockRequest,
)

class UserSerializer(serializers.ModelSerializer):
    """Serializer for reading User profile information."""
    class Meta:
        model = User
        fields = [
            "id", "email", "name", "phone", "role", "sub_role",
            "address", "is_active", "is_staff", "is_superuser", "is_available",
        ]
        read_only_fields = ["is_staff", "is_superuser"]


class UserBriefSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'name', 'email']


class RegisterSerializer(serializers.ModelSerializer):
    """Serializer for handling User registration with custom fields, sub-role validation, and password hashing."""
    email = serializers.EmailField(
        validators=[UniqueValidator(queryset=User.objects.all(), message="already registered")]
    )
    password = serializers.CharField(write_only=True, required=True, style={'input_type': 'password'})
    # Overwrite the field definition to allow display strings in validation
    role = serializers.CharField(required=True)
    sub_role = serializers.CharField(required=False, allow_blank=True, allow_null=True)

    class Meta:
        model = User
        fields = ('email', 'password', 'name', 'phone', 'role', 'sub_role', 'address')
        extra_kwargs = {
            'name': {'required': True}
        }

    def validate_role(self, value):
        """Map standard and display role names into db choices."""
        val = value.strip().lower()
        if val in ['waste provider', 'provider']:
            return 'provider'
        elif val in ['buyer']:
            return 'buyer'
        elif val in ['worker']:
            return 'worker'
        elif val in ['fertilizer manager', 'fertilizer_manager']:
            return 'fertilizer_manager'
        else:
            raise serializers.ValidationError(
                "Invalid role. Options are: Waste Provider, Buyer, Worker, or Fertilizer Manager."
            )

    def validate(self, attrs):
        """Perform conditional validation on sub_role based on the mapped role."""
        role = attrs.get('role')
        sub_role = attrs.get('sub_role')

        if role == 'worker':
            if not sub_role:
                raise serializers.ValidationError({
                    "sub_role": "Worker sub-role must be driver or helper."
                })
            
            sub_val = sub_role.strip().lower()
            if sub_val in ['driver', 'helper']:
                attrs['sub_role'] = sub_val
            else:
                raise serializers.ValidationError({
                    "sub_role": "Worker sub-role must be driver or helper."
                })
        else:
            if sub_role is not None and sub_role != "":
                raise serializers.ValidationError({
                    "sub_role": "Sub-role is not allowed for non-worker roles."
                })
            attrs['sub_role'] = None

        return attrs

    def create(self, validated_data):
        """Create a user with hashed password, role, and address assignment."""
        password = validated_data.pop("password", None)
        role = validated_data.get("role")
        sub_role = validated_data.get("sub_role")

        if role == "worker":
            if sub_role not in ["driver", "helper"]:
                raise serializers.ValidationError({
                    "sub_role": "Worker sub-role must be driver or helper."
                })
            validated_data["is_active"] = False
        else:
            if sub_role is not None and sub_role != "":
                raise serializers.ValidationError({
                    "sub_role": "Sub-role is not allowed for non-worker roles."
                })
            validated_data["is_active"] = True

        user = User(**validated_data)
        if password:
            user.set_password(password)
        user.save()
        return user


class MyTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Custom SimpleJWT Serializer to append extra user fields inside token payload and response."""
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)

        # Add custom claims into the JWT token payload
        token['email'] = user.email
        token['role'] = user.role
        token['sub_role'] = user.sub_role
        token['name'] = user.name
        return token

    def validate(self, attrs):
        email = attrs.get('email')
        password = attrs.get('password')
        
        # Pre-authenticate to check for inactive users to return the custom approval message
        User = get_user_model()
        try:
            user_obj = User.objects.get(email=email)
            if not user_obj.is_active:
                if user_obj.check_password(password):
                    raise AuthenticationFailed("Your worker account is waiting for admin approval.")
        except User.DoesNotExist:
            pass

        # The base validate method handles password checking and returns access/refresh keys
        data = super().validate(attrs)

        # Add user details to response body alongside tokens for easy React state consumption
        data['user'] = UserSerializer(self.user).data
        return data


class VegetablePriceSerializer(serializers.ModelSerializer):
    class Meta:
        model = VegetablePrice
        fields = ('id', 'name', 'price_per_kg', 'waste_price_per_kg', 'updated_at')



class PickupTaskItemSerializer(serializers.ModelSerializer):
    price = serializers.SerializerMethodField()
    estimated_price = serializers.SerializerMethodField()
    actual_price = serializers.SerializerMethodField()
    waste_price_per_kg = serializers.SerializerMethodField()

    class Meta:
        model = PickupTaskItem
        fields = (
            'id', 'waste_name', 'estimated_quantity', 'actual_quantity_collected',
            'price', 'estimated_price', 'actual_price', 'waste_price_per_kg'
        )

    def _get_veg_price(self, waste_name):
        import re
        clean_name = re.sub(r'(?i)\bwaste\b', '', waste_name).strip()
        try:
            return VegetablePrice.objects.get(name__iexact=clean_name).price_per_kg
        except VegetablePrice.DoesNotExist:
            veg = VegetablePrice.objects.filter(name__icontains=clean_name).first()
            if veg:
                return veg.price_per_kg
        return None

    def get_waste_price_per_kg(self, obj):
        veg_price = self._get_veg_price(obj.waste_name)
        if veg_price is not None:
            return Decimal(veg_price) * Decimal('0.125')
        return Decimal('0.00')

    def get_estimated_price(self, obj):
        veg_price = self._get_veg_price(obj.waste_name)
        if veg_price is not None and obj.estimated_quantity is not None:
            return Decimal(obj.estimated_quantity) * (Decimal(veg_price) * Decimal('0.125'))
        return Decimal('0.00')

    def get_actual_price(self, obj):
        veg_price = self._get_veg_price(obj.waste_name)
        if veg_price is not None and obj.actual_quantity_collected is not None:
            return Decimal(obj.actual_quantity_collected) * (Decimal(veg_price) * Decimal('0.125'))
        return None

    def get_price(self, obj):
        actual = self.get_actual_price(obj)
        if actual is not None:
            return actual
        return self.get_estimated_price(obj)


class PickupTaskSerializer(serializers.ModelSerializer):
    provider_details = UserSerializer(source='provider', read_only=True)
    driver_details = UserSerializer(source='driver', read_only=True)
    helper_details = UserSerializer(source='helper', read_only=True)
    provider = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(role='provider'),
        required=False
    )
    waste_type = serializers.CharField(required=False)
    estimated_quantity = serializers.DecimalField(max_digits=10, decimal_places=2, required=False)
    items = PickupTaskItemSerializer(many=True, required=False)
    price = serializers.SerializerMethodField()
    calculated_price = serializers.SerializerMethodField()
    estimated_price = serializers.SerializerMethodField()
    actual_price = serializers.SerializerMethodField()
    waste_price_per_kg = serializers.SerializerMethodField()

    class Meta:
        model = PickupTask
        fields = (
            'id', 'provider', 'provider_details', 
            'driver', 'driver_details', 
            'helper', 'helper_details', 
            'status', 'provider_confirmed', 'waste_type', 
            'estimated_quantity', 'actual_quantity_collected', 
            'description', 'created_at', 'updated_at', 
            'assigned_at', 'completed_at', 'items',
            'price', 'calculated_price', 'estimated_price', 'actual_price', 'waste_price_per_kg'
        )
        read_only_fields = ('created_at', 'updated_at', 'assigned_at', 'completed_at', 'provider_confirmed')

    def _get_veg_price(self, waste_type):
        import re
        clean_name = re.sub(r'(?i)\bwaste\b', '', waste_type).strip()
        try:
            return VegetablePrice.objects.get(name__iexact=clean_name).price_per_kg
        except VegetablePrice.DoesNotExist:
            veg = VegetablePrice.objects.filter(name__icontains=clean_name).first()
            if veg:
                return veg.price_per_kg
        return None

    def get_waste_price_per_kg(self, obj):
        if obj.pk and obj.items.exists():
            first_item = obj.items.first()
            if first_item:
                val = PickupTaskItemSerializer(first_item, context=self.context).get_waste_price_per_kg(first_item)
                return Decimal(val) if val is not None else Decimal('0.00')
        
        veg_price = self._get_veg_price(obj.waste_type)
        if veg_price is not None:
            return Decimal(veg_price) * Decimal('0.125')
        return Decimal('0.00')

    def get_estimated_price(self, obj):
        if obj.pk and obj.items.exists():
            total = Decimal('0.00')
            for item in obj.items.all():
                val = PickupTaskItemSerializer(item, context=self.context).get_estimated_price(item)
                if val is not None:
                    total += Decimal(val)
            return total
        
        veg_price = self._get_veg_price(obj.waste_type)
        if veg_price is not None and obj.estimated_quantity is not None:
            return Decimal(obj.estimated_quantity) * (Decimal(veg_price) * Decimal('0.125'))
        return Decimal('0.00')

    def get_actual_price(self, obj):
        if obj.pk and obj.items.exists():
            prices = [PickupTaskItemSerializer(item, context=self.context).get_actual_price(item) for item in obj.items.all()]
            valid_prices = [Decimal(p) for p in prices if p is not None]
            if valid_prices:
                return sum(valid_prices, Decimal('0.00'))
            return None
            
        veg_price = self._get_veg_price(obj.waste_type)
        if veg_price is not None and obj.actual_quantity_collected is not None:
            return Decimal(obj.actual_quantity_collected) * (Decimal(veg_price) * Decimal('0.125'))
        return None

    def get_price(self, obj):
        actual = self.get_actual_price(obj)
        if actual is not None:
            return actual
        return self.get_estimated_price(obj)

    def get_calculated_price(self, obj):
        return self.get_price(obj)

    def validate(self, attrs):
        request = self.context.get('request')
        user = request.user if request else None

        if user and user.role == 'admin' and 'provider' not in attrs and not self.instance:
            raise serializers.ValidationError({"provider": "Provider must be specified."})

        driver = attrs.get('driver')
        helper = attrs.get('helper')

        if driver:
            if driver.role != 'worker' or driver.sub_role != 'driver':
                raise serializers.ValidationError({"driver": "Driver must be a worker with the sub-role 'driver'."})
            if not driver.is_available and (not self.instance or self.instance.driver != driver):
                raise serializers.ValidationError({"driver": "Driver is currently unavailable."})

        if helper:
            if helper.role != 'worker' or helper.sub_role != 'helper':
                raise serializers.ValidationError({"helper": "Helper must be a worker with the sub-role 'helper'."})
            if not helper.is_available and (not self.instance or self.instance.helper != helper):
                raise serializers.ValidationError({"helper": "Helper is currently unavailable."})

        # Require estimated_quantity and waste_type only if items are not provided
        items = attrs.get('items')
        if not items and not self.instance:
            if 'waste_type' not in attrs:
                raise serializers.ValidationError({"waste_type": "This field is required when no items are provided."})
            if 'estimated_quantity' not in attrs:
                raise serializers.ValidationError({"estimated_quantity": "This field is required when no items are provided."})

        return attrs

    def create(self, validated_data):
        items_data = validated_data.pop('items', [])
        
        # Calculate waste_type and estimated_quantity if items are provided
        if items_data:
            validated_data['waste_type'] = ", ".join(item['waste_name'] for item in items_data)[:100]
            validated_data['estimated_quantity'] = sum(item['estimated_quantity'] for item in items_data)
            actual_sum = sum(item['actual_quantity_collected'] for item in items_data if item.get('actual_quantity_collected') is not None)
            if any(item.get('actual_quantity_collected') is not None for item in items_data):
                validated_data['actual_quantity_collected'] = actual_sum
        
        pickup_task = PickupTask.objects.create(**validated_data)
        
        for item_data in items_data:
            PickupTaskItem.objects.create(pickup_task=pickup_task, **item_data)
            
        return pickup_task

    def update(self, instance, validated_data):
        items_data = validated_data.pop('items', None)
        
        # Update flat fields
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
            
        if items_data is not None:
            # Delete old items and create new ones
            instance.items.all().delete()
            for item_data in items_data:
                PickupTaskItem.objects.create(pickup_task=instance, **item_data)
                
            # Recalculate based on the updated items
            instance.waste_type = ", ".join(item['waste_name'] for item in items_data)[:100]
            instance.estimated_quantity = sum(item['estimated_quantity'] for item in items_data)
            actual_sum = sum(item['actual_quantity_collected'] for item in items_data if item.get('actual_quantity_collected') is not None)
            if any(item.get('actual_quantity_collected') is not None for item in items_data):
                instance.actual_quantity_collected = actual_sum
            else:
                instance.actual_quantity_collected = None
                
        instance.save()
        return instance


class FertilizerStockSerializer(serializers.ModelSerializer):
    """
    Serializer for Fertilizer Stock items.
    """
    class Meta:
        model = FertilizerStock
        fields = (
            'id', 'name', 'quantity_kg', 'price_per_kg', 'updated_at',
            'slug', 'description', 'category', 'crop_suitability',
            'usage_instructions', 'nutrient_summary', 'image', 'is_available',
            'rating_average', 'review_count', 'created_at'
        )
        read_only_fields = ('rating_average', 'review_count', 'created_at', 'updated_at')


class FertilizerBriefSerializer(serializers.ModelSerializer):
    class Meta:
        model = FertilizerStock
        fields = ['id', 'name', 'price_per_kg', 'image']


class OrderSerializer(serializers.ModelSerializer):
    buyer_details = UserBriefSerializer(source='buyer', read_only=True)
    fertilizer_details = FertilizerBriefSerializer(source='fertilizer', read_only=True)
    delivery_driver_details = UserSerializer(source='delivery_driver', read_only=True)
    buyer = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(role='buyer'),
        required=False
    )
    delivery_driver = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(role='worker', sub_role='driver'),
        required=False,
        allow_null=True
    )
    created_at = serializers.DateTimeField(read_only=True)  # add this

    class Meta:
        model = Order
        fields = (
            'id', 'buyer', 'buyer_details', 
            'fertilizer', 'fertilizer_details', 
            'quantity', 'total_price', 'delivery_address',
            'status', 'delivery_status', 
            'delivery_driver', 'delivery_driver_details',
            'payment_method', 'payment_status', 'payment_reference',
            'paid_at', 'cancelled_at', 'cancel_reason', 'delivered_at', 'confirmed_at',
            'created_at', 'updated_at'
        )
        read_only_fields = (
            'total_price', 'payment_method', 'payment_status', 'payment_reference',
            'paid_at', 'cancelled_at', 'cancel_reason', 'delivered_at', 'confirmed_at',
            'created_at', 'updated_at'
        )

    def validate(self, attrs):
        request = self.context.get('request')
        user = request.user if request else None

        if user and user.role == 'admin' and 'buyer' not in attrs and not self.instance:
            raise serializers.ValidationError({"buyer": "Buyer must be specified."})

        # Force default statuses on creation for non-admin/non-manager users (buyers)
        if not self.instance:
            if user and user.role not in ['admin', 'fertilizer_manager']:
                attrs['delivery_status'] = 'pending'
                # Restrict status (payment status) to valid initial choices
                status_val = attrs.get('status', 'pending')
                if status_val not in ['pending', 'cash_on_delivery', 'completed']:
                    attrs['status'] = 'pending'

        # Validate that order quantity does not exceed available stock
        if not self.instance:
            fertilizer = attrs.get('fertilizer')
            quantity = attrs.get('quantity')
            if fertilizer and quantity is not None:
                if fertilizer.quantity_kg < quantity:
                    raise serializers.ValidationError({
                        "quantity": f"Insufficient stock. Only {fertilizer.quantity_kg}kg of {fertilizer.name} is available."
                    })

        delivery_driver = attrs.get('delivery_driver')
        if delivery_driver and (not self.instance or self.instance.delivery_driver != delivery_driver):
            if delivery_driver.role != 'worker' or delivery_driver.sub_role != 'driver':
                raise serializers.ValidationError({"delivery_driver": "Delivery driver must be a worker with the sub-role 'driver'."})
            if not delivery_driver.is_available:
                raise serializers.ValidationError({"delivery_driver": "Delivery driver is currently unavailable."})

        return attrs



class ProviderPaymentSerializer(serializers.ModelSerializer):
    provider_details = UserBriefSerializer(source='provider', read_only=True)
    provider = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(role='provider'),
        required=True
    )
    paid_at = serializers.DateTimeField(read_only=True)  # add this

    class Meta:
        model = ProviderPayment
        fields = (
            'id', 'provider', 'provider_details', 'amount', 'status', 'notes',
            'order', 'verified_quantity_kg', 'contribution_value', 'contribution_percentage',
            'distributable_pool', 'transaction_reference', 'eligible_at', 'created_at', 'paid_at'
        )
        read_only_fields = ('created_at', 'paid_at', 'eligible_at')


class UserManagementSerializer(serializers.ModelSerializer):
    """
    Serializer for admin to manage all user properties.
    """
    password = serializers.CharField(write_only=True, required=False, allow_blank=True, allow_null=True)

    class Meta:
        model = User
        fields = ('id', 'email', 'name', 'phone', 'role', 'sub_role', 'address', 'is_active', 'is_staff', 'password')

    def create(self, validated_data):
        password = validated_data.pop('password', None)
        user = User(**validated_data)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save()
        return user

    def update(self, instance, validated_data):
        password = validated_data.pop('password', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        if password:
            instance.set_password(password)
        instance.save()
        return instance





class FertilizerManagerCreateSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ["id", "email", "password", "name", "phone", "address"]
        read_only_fields = ["id"]

    def create(self, validated_data):
        password = validated_data.pop("password")
        user = User(
            **validated_data,
            role="fertilizer_manager",
            sub_role=None,
            is_active=True,
        )
        user.set_password(password)
        user.save()
        return user


class BatchContributionSerializer(serializers.ModelSerializer):
    provider_details = UserSerializer(source='provider', read_only=True)

    class Meta:
        model = BatchContribution
        fields = (
            'id', 'batch', 'pickup_task', 'provider', 'provider_details',
            'verified_quantity_kg', 'contribution_value'
        )
        read_only_fields = ('provider', 'verified_quantity_kg', 'contribution_value')


class WasteToFertilizerBatchSerializer(serializers.ModelSerializer):
    fertilizer_stock_details = FertilizerStockSerializer(source='fertilizer_stock', read_only=True)
    pickup_tasks = serializers.PrimaryKeyRelatedField(
        many=True, write_only=True, queryset=PickupTask.objects.all(), required=False
    )
    pickup_task = serializers.PrimaryKeyRelatedField(
        queryset=PickupTask.objects.all(), required=False, allow_null=True
    )
    contributions = BatchContributionSerializer(many=True, read_only=True)

    class Meta:
        model = WasteToFertilizerBatch
        fields = (
            'id', 'fertilizer_stock', 'fertilizer_stock_details', 'status',
            'waste_processed_kg', 'fertilizer_produced_kg', 'processed_at',
            'created_at', 'pickup_task', 'pickup_tasks', 'contributions'
        )
        read_only_fields = ('status', 'waste_processed_kg', 'fertilizer_produced_kg', 'processed_at', 'created_at')

    def validate(self, attrs):
        pickup_tasks = attrs.get('pickup_tasks', [])
        pickup_task = attrs.get('pickup_task')

        all_tasks = list(pickup_tasks)
        if pickup_task and pickup_task not in all_tasks:
            all_tasks.append(pickup_task)

        if not all_tasks:
            raise serializers.ValidationError("At least one pickup task must be specified (via pickup_task or pickup_tasks).")

        for task in all_tasks:
            if task.status != 'completed':
                raise serializers.ValidationError(f"Pickup task #{task.id} is not completed.")
            if not hasattr(task, 'verification'):
                raise serializers.ValidationError(f"Pickup task #{task.id} is not verified.")
            if task.is_converted:
                raise serializers.ValidationError(f"Pickup task #{task.id} has already been converted.")
            if hasattr(task, 'batch_contribution'):
                raise serializers.ValidationError(f"Pickup task #{task.id} is already in another batch.")

        return attrs

    def create(self, validated_data):
        from django.db import transaction
        pickup_tasks = validated_data.pop('pickup_tasks', [])
        
        all_tasks = list(pickup_tasks)
        pickup_task = validated_data.get('pickup_task')
        if pickup_task and pickup_task not in all_tasks:
            all_tasks.append(pickup_task)

        with transaction.atomic():
            if len(all_tasks) == 1:
                validated_data['pickup_task'] = all_tasks[0]
            else:
                validated_data['pickup_task'] = None

            batch = WasteToFertilizerBatch.objects.create(**validated_data)
            
            total_waste_processed = 0
            for task in all_tasks:
                if hasattr(task, 'verification'):
                    actual_qty = task.verification.actual_quantity
                else:
                    actual_qty = task.actual_quantity_collected if task.actual_quantity_collected is not None else task.estimated_quantity
                
                from accounts.views import get_pickup_task_waste_value
                value = get_pickup_task_waste_value(task)
                
                BatchContribution.objects.create(
                    batch=batch,
                    pickup_task=task,
                    provider=task.provider,
                    verified_quantity_kg=actual_qty,
                    contribution_value=value
                )
                task.is_converted = True
                task.save()
                total_waste_processed += actual_qty

            batch.waste_processed_kg = total_waste_processed
            batch.save()
            
        return batch


class SupportTicketSerializer(serializers.ModelSerializer):
    user_details = UserSerializer(source='user', read_only=True)

    class Meta:
        model = SupportTicket
        fields = (
            'id', 'user', 'user_details', 
            'subject', 'message', 'status', 
            'admin_response', 'created_at', 'updated_at'
        )
        read_only_fields = ('user', 'created_at', 'updated_at')


class LeaveSerializer(serializers.ModelSerializer):
    worker_details = UserSerializer(source='worker', read_only=True)

    class Meta:
        model = Leave
        fields = (
            'id', 'worker', 'worker_details',
            'start_date', 'end_date', 'reason',
            'status', 'created_at', 'updated_at'
        )
        read_only_fields = ('worker', 'created_at', 'updated_at')

    def validate(self, attrs):
        request = self.context.get('request')
        user = request.user if request else None
        
        if not user or user.is_anonymous:
            raise serializers.ValidationError("Authentication required.")

        # Only apply worker assignment rules on creation (not updates/patches)
        if not self.instance:
            if user.role != 'admin':
                # Workers/helpers automatically become the leave's applicant
                attrs['worker'] = user
            elif 'worker' not in attrs:
                raise serializers.ValidationError({"worker": "This field is required for admin user."})
            
        # Validate that start_date is before or equal to end_date
        start_date = attrs.get('start_date')
        end_date = attrs.get('end_date')
        if start_date and end_date and start_date > end_date:
            raise serializers.ValidationError({"end_date": "End date must be after or equal to start date."})
            
        return attrs


class NotificationSerializer(serializers.ModelSerializer):
    """Serializer for in-app Notifications — backward-compatible + new fields."""
    pickup_task_id = serializers.SerializerMethodField()

    def get_pickup_task_id(self, obj):
        return obj.pickup_task_id  # None for non-pickup notifications

    class Meta:
        model = Notification
        fields = (
            'id', 'recipient', 'pickup_task_id',
            'notification_type', 'title', 'message',
            'is_read', 'created_at',
            'related_object_type', 'related_object_id', 'action_url'
        )
        read_only_fields = (
            'recipient', 'pickup_task_id', 'notification_type',
            'title', 'message', 'created_at',
            'related_object_type', 'related_object_id', 'action_url'
        )


# ─── Waste Verification & Dispute ─────────────────────────────────────────────

class WasteVerificationItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = WasteVerificationItem
        fields = ('id', 'pickup_task_item', 'actual_quantity', 'difference_reason')


class WasteVerificationSerializer(serializers.ModelSerializer):
    items = WasteVerificationItemSerializer(many=True, required=False)
    helper_details = UserSerializer(source='helper', read_only=True)

    class Meta:
        model = WasteVerification
        fields = (
            'id', 'pickup_task', 'helper', 'helper_details',
            'estimated_quantity', 'actual_quantity',
            'difference_reason', 'evidence', 'items', 'created_at'
        )
        read_only_fields = ('helper', 'estimated_quantity', 'created_at')

    def validate(self, attrs):
        request = self.context.get('request')
        user = request.user if request else None
        pickup_task = attrs.get('pickup_task') or (self.instance.pickup_task if self.instance else None)

        if not pickup_task:
            raise serializers.ValidationError({'pickup_task': 'Pickup task is required.'})
        if pickup_task.status != 'in_progress':
            raise serializers.ValidationError(
                {'pickup_task': 'Pickup must be in_progress to submit verification.'}
            )
        if user and pickup_task.helper != user:
            raise serializers.ValidationError(
                {'pickup_task': 'Only the assigned helper can verify this pickup.'}
            )

        actual = attrs.get('actual_quantity')
        estimated = pickup_task.estimated_quantity
        if actual != estimated and not attrs.get('difference_reason', '').strip():
            raise serializers.ValidationError(
                {'difference_reason': 'Difference reason is required when actual quantity differs from estimated.'}
            )
        return attrs

    def create(self, validated_data):
        from django.db import transaction
        items_data = validated_data.pop('items', [])
        request = self.context.get('request')
        user = request.user

        with transaction.atomic():
            pickup_task = validated_data['pickup_task']
            validated_data['helper'] = user
            validated_data['estimated_quantity'] = pickup_task.estimated_quantity
            verification = WasteVerification.objects.create(**validated_data)

            for item_data in items_data:
                WasteVerificationItem.objects.create(verification=verification, **item_data)

            # Auto-complete the pickup task
            pickup_task.status = 'completed'
            pickup_task.actual_quantity_collected = validated_data['actual_quantity']
            pickup_task.save()

            # Auto-create dispute if quantities differ
            if validated_data['actual_quantity'] != pickup_task.estimated_quantity:
                WasteDispute.objects.create(
                    verification=verification,
                    provider=pickup_task.provider,
                    status='awaiting_provider'
                )

        return verification


class WasteDisputeSerializer(serializers.ModelSerializer):
    class Meta:
        model = WasteDispute
        fields = (
            'id', 'verification', 'provider', 'status',
            'provider_reason', 'admin_resolution',
            'resolved_by', 'resolved_at', 'created_at', 'updated_at'
        )
        read_only_fields = ('verification', 'provider', 'resolved_by', 'resolved_at', 'created_at', 'updated_at')


# ─── Delivery Status Events ────────────────────────────────────────────────────

class DeliveryStatusEventSerializer(serializers.ModelSerializer):
    changed_by_details = UserSerializer(source='changed_by', read_only=True)

    class Meta:
        model = DeliveryStatusEvent
        fields = ('id', 'order', 'status', 'changed_by', 'changed_by_details', 'remarks', 'created_at')
        read_only_fields = ('order', 'changed_by', 'created_at')


# ─── Fertilizer Reviews ────────────────────────────────────────────────────────

class FertilizerReviewSerializer(serializers.ModelSerializer):
    buyer_details = UserSerializer(source='buyer', read_only=True)

    class Meta:
        model = FertilizerReview
        fields = ('id', 'fertilizer', 'buyer', 'buyer_details', 'rating', 'comment', 'created_at')
        read_only_fields = ('buyer', 'created_at')

    def validate_rating(self, value):
        if not 1 <= value <= 5:
            raise serializers.ValidationError('Rating must be between 1 and 5.')
        return value

    def validate(self, attrs):
        request = self.context.get('request')
        user = request.user if request else None
        fertilizer = attrs.get('fertilizer')
        if user and fertilizer:
            has_completed = Order.objects.filter(
                buyer=user, fertilizer=fertilizer, status='completed'
            ).exists()
            if not has_completed:
                raise serializers.ValidationError(
                    'You can only review a fertilizer after completing an order for it.'
                )
        return attrs





# ─── Recommendation ────────────────────────────────────────────────────────────

class RecommendationSerializer(serializers.ModelSerializer):
    recommended_fertilizer_details = FertilizerStockSerializer(source='recommended_fertilizer', read_only=True)

    class Meta:
        model = Recommendation
        fields = (
            'id', 'buyer', 'preferred_crop', 'soil_type', 'area_acres',
            'recommended_fertilizer', 'recommended_fertilizer_details',
            'recommended_quantity_kg', 'reason', 'suggested_fertilizer_name', 'created_at'
        )
        read_only_fields = ('buyer', 'recommended_fertilizer', 'recommended_quantity_kg', 'reason', 'suggested_fertilizer_name', 'created_at')


class FertilizerStockRequestSerializer(serializers.ModelSerializer):
    class Meta:
        model = FertilizerStockRequest
        fields = (
            'id', 'buyer', 'recommendation', 'fertilizer_name',
            'preferred_crop', 'soil_type', 'area_acres',
            'requested_quantity_kg', 'status', 'created_at', 'updated_at'
        )
        read_only_fields = (
            'id', 'buyer', 'recommendation', 'fertilizer_name',
            'preferred_crop', 'soil_type', 'area_acres',
            'requested_quantity_kg', 'created_at', 'updated_at'
        )



# ─── Facility Settings ─────────────────────────────────────────────────────────

class FacilitySettingsSerializer(serializers.ModelSerializer):
    manager_details = UserSerializer(source='manager', read_only=True)

    class Meta:
        model = FacilitySettings
        fields = (
            'id', 'manager', 'manager_details',
            'facility_name', 'address', 'phone', 'operating_hours',
            'daily_processing_capacity_kg', 'conversion_ratio',
            'is_accepting_waste', 'updated_at'
        )
        read_only_fields = ('manager', 'updated_at')


# ─── Custom Action Payloads & Documentations ───────────────────────────────────

class ChatbotHistoryItemSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=['user', 'assistant'])
    content = serializers.CharField()


class ChatbotRequestSerializer(serializers.Serializer):
    message = serializers.CharField(required=True, help_text="The user's query.")
    history = ChatbotHistoryItemSerializer(many=True, required=False, help_text="Conversation history.")


class ChatbotResponseSerializer(serializers.Serializer):
    reply = serializers.CharField()


class ReportSummarySerializer(serializers.Serializer):
    total_waste_collected_kg = serializers.FloatField()
    total_fertilizer_produced_kg = serializers.FloatField()
    total_fertilizer_sold_kg = serializers.FloatField()
    total_revenue = serializers.FloatField()
    active_drivers_count = serializers.IntegerField()
    active_helpers_count = serializers.IntegerField()


class MonthlyWasteSerializer(serializers.Serializer):
    month = serializers.CharField()
    quantity_kg = serializers.FloatField()


class MonthlySalesSerializer(serializers.Serializer):
    month = serializers.CharField()
    revenue = serializers.FloatField()


class ProviderContributionSerializer(serializers.Serializer):
    provider_email = serializers.EmailField()
    total_waste_kg = serializers.FloatField()
    total_value = serializers.FloatField()


class InventoryItemSerializer(serializers.Serializer):
    fertilizer_name = serializers.CharField()
    stock_kg = serializers.FloatField()


class WasteReportDetailsSerializer(serializers.Serializer):
    waste_type = serializers.CharField()
    total_qty = serializers.FloatField()
    count = serializers.IntegerField()


class WasteReportSerializer(serializers.Serializer):
    total_waste_collected_kg = serializers.FloatField()
    completed_pickups_count = serializers.IntegerField()
    details = WasteReportDetailsSerializer(many=True)


class OrderReportDetailsSerializer(serializers.Serializer):
    fertilizer__name = serializers.CharField(required=False)
    total_qty = serializers.FloatField()
    total_rev = serializers.FloatField()
    count = serializers.IntegerField()


class OrderReportSerializer(serializers.Serializer):
    total_orders_completed = serializers.IntegerField()
    total_revenue = serializers.FloatField()
    total_quantity_kg = serializers.FloatField()
    details = OrderReportDetailsSerializer(many=True)


class WorkerActiveTaskSerializer(serializers.Serializer):
    task_id = serializers.IntegerField()
    status = serializers.CharField()
    provider_email = serializers.EmailField()
    waste_type = serializers.CharField()
    estimated_quantity = serializers.FloatField()


class WorkerAssignmentReportSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    name = serializers.CharField()
    email = serializers.EmailField()
    sub_role = serializers.CharField()
    phone = serializers.CharField(allow_null=True)
    active_tasks_count = serializers.IntegerField()
    completed_tasks_count = serializers.IntegerField()
    active_tasks = WorkerActiveTaskSerializer(many=True)


class FertilizerStockReportSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    name = serializers.CharField()
    quantity_kg = serializers.FloatField()
    price_per_kg = serializers.FloatField()


class AdminReportResponseSerializer(serializers.Serializer):
    summary = ReportSummarySerializer()
    pickup_status_distribution = serializers.DictField(child=serializers.IntegerField())
    order_status_distribution = serializers.DictField(child=serializers.IntegerField())
    monthly_waste = MonthlyWasteSerializer(many=True)
    monthly_sales = MonthlySalesSerializer(many=True)
    provider_contributions = ProviderContributionSerializer(many=True)
    inventory = InventoryItemSerializer(many=True)
    waste_collected = WasteReportSerializer()
    orders = OrderReportSerializer()
    workers_assignment = WorkerAssignmentReportSerializer(many=True)
    fertilizer_stock = FertilizerStockReportSerializer(many=True)


class FertilizerStockImageSerializer(serializers.Serializer):
    image = serializers.ImageField(required=True, help_text="Image file to upload")


class PickupConfirmResponseSerializer(serializers.Serializer):
    message = serializers.CharField()


class PickupConvertResponseSerializer(serializers.Serializer):
    message = serializers.CharField()
    fertilizer_name = serializers.CharField()
    waste_processed_kg = serializers.FloatField()
    fertilizer_produced_kg = serializers.FloatField()
    batch_id = serializers.IntegerField()


class BatchCompleteRequestSerializer(serializers.Serializer):
    fertilizer_produced_kg = serializers.DecimalField(
        max_digits=12, decimal_places=2, required=True,
        help_text="Quantity of fertilizer produced in kg"
    )


class OrderAssignDriverRequestSerializer(serializers.Serializer):
    delivery_driver = serializers.IntegerField(
        required=True,
        help_text="ID of the worker user with driver sub-role"
    )


class OrderCancelRequestSerializer(serializers.Serializer):
    cancel_reason = serializers.CharField(
        required=False, allow_blank=True,
        help_text="Reason for cancellation"
    )


class OrderDeliveryStatusRequestSerializer(serializers.Serializer):
    delivery_status = serializers.ChoiceField(
        choices=['out_for_delivery', 'delivered'],
        required=True,
        help_text="New delivery status"
    )
    remarks = serializers.CharField(
        required=False, allow_blank=True,
        help_text="Remarks regarding status change"
    )


class OrderDistributeWagesRequestSerializer(serializers.Serializer):
    distributable_pool = serializers.DecimalField(
        max_digits=12, decimal_places=2, required=True,
        help_text="Wages distributable pool amount"
    )


class ProviderPaymentMarkPaidRequestSerializer(serializers.Serializer):
    transaction_reference = serializers.CharField(
        required=False, allow_blank=True,
        help_text="Transaction reference code"
    )


class WasteDisputeProviderResponseRequestSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(
        choices=['accept', 'dispute'],
        required=True,
        help_text="Accept or dispute decision"
    )
    provider_reason = serializers.CharField(
        required=False, allow_blank=True,
        help_text="Provider's explanation/reason"
    )


class WasteDisputeResolveRequestSerializer(serializers.Serializer):
    admin_resolution = serializers.CharField(
        required=True,
        help_text="Resolution details from admin"
    )

