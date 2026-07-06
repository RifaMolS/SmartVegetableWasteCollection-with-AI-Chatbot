# 🚀 Backend Fix Instructions — VeggieLoop Converter Module

---

## Fix 1 — Add `variant` to ProductionBatch Serializer

**File:** `your_app/serializers.py`

```python
class ProductionBatchSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductionBatch
        fields = ['id', 'variant', 'quantity', 'status', 'created_at']
```

If the model field is named differently (e.g. `fertilizer_type`), add this:

```python
class ProductionBatchSerializer(serializers.ModelSerializer):
    variant = serializers.SerializerMethodField()

    class Meta:
        model = ProductionBatch
        fields = ['id', 'variant', 'quantity', 'status', 'created_at']

    def get_variant(self, obj):
        return obj.fertilizer_type or obj.type or obj.name or ''
```

---

## Fix 2 — Add PROCESSING to ProductionBatch status choices

**File:** `your_app/models.py`

```python
class ProductionBatch(models.Model):
    STATUS_CHOICES = [
        ('PROCESSING', 'Processing'),
        ('ACTIVE', 'Active'),
        ('READY', 'Ready'),
        ('COMPLETED', 'Completed'),
    ]
    variant = models.CharField(max_length=100)
    quantity = models.FloatField(default=0)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='PROCESSING')
    created_at = models.DateTimeField(auto_now_add=True)
```

After editing, run:
```bash
python manage.py makemigrations
python manage.py migrate
```

---

## Fix 3 — Enable DELETE on ProductionBatch endpoint

**File:** `your_app/views.py`

```python
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from .models import ProductionBatch
from .serializers import ProductionBatchSerializer

class ProductionBatchViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = ProductionBatchSerializer

    def get_queryset(self):
        return ProductionBatch.objects.all().order_by('-created_at')
```

> Using `ModelViewSet` automatically enables GET, POST, PATCH, and DELETE.
> If you are currently using `ReadOnlyModelViewSet`, change it to `ModelViewSet`.

---

## Fix 4 — Clean up zero-quantity records

Run this in Django shell:

```bash
python manage.py shell
```

```python
from your_app.models import ProductionBatch
ProductionBatch.objects.filter(quantity=0).delete()
ProductionBatch.objects.filter(quantity__isnull=True).delete()
```

---

## Fix 5 — Add CONVERTED to WasteListing status choices

**File:** `your_app/models.py`

```python
class WasteListing(models.Model):
    STATUS_CHOICES = [
        ('AVAILABLE', 'Available'),
        ('PENDING', 'Pending'),
        ('ONGOING', 'Ongoing'),
        ('PICKED_UP', 'Picked Up'),
        ('COLLECTED', 'Collected'),
        ('VERIFIED', 'Verified'),
        ('CONVERTED', 'Converted'),
        ('DELIVERED', 'Delivered'),
    ]
```

After editing, run:
```bash
python manage.py makemigrations
python manage.py migrate
```

---

## Fix 6 — Add provider_name to WasteListing Serializer

**File:** `your_app/serializers.py`

```python
class WasteListingSerializer(serializers.ModelSerializer):
    provider_name = serializers.SerializerMethodField()

    class Meta:
        model = WasteListing
        fields = [
            'id', 'waste_type', 'quantity', 'price', 'status',
            'provider', 'provider_name', 'created_at',
        ]

    def get_provider_name(self, obj):
        if obj.provider:
            return obj.provider.get_full_name() or obj.provider.username or obj.provider.email
        return 'Unknown'
```

---

## Fix 7 — Create update_stock inventory endpoint

**File:** `your_app/views.py`

```python
from rest_framework.decorators import action
from rest_framework.response import Response

class InventoryViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]

    @action(detail=False, methods=['post'])
    def update_stock(self, request):
        variant = request.data.get('variant')
        qty = float(request.data.get('quantity_add', 0))
        obj, _ = Fertilizer.objects.get_or_create(variant=variant, defaults={'quantity': 0})
        obj.quantity += qty
        obj.save()
        return Response({'status': 'updated', 'new_quantity': obj.quantity})
```

**File:** `your_app/urls.py`

```python
from rest_framework.routers import DefaultRouter
from .views import InventoryViewSet

router = DefaultRouter()
router.register(r'inventory', InventoryViewSet, basename='inventory')
```

---

## Fix 8 — Stock & Batches: Fix Fertilizer Variant Name Mismatch

**Problem:** The Stock & Batches page shows "ORGANIC" but the Converter sends `"Organic Standard"`, `"Nitrogen Rich"`, `"Potassium Boost"`. They must match exactly.

### Step 1 — Update existing database records

Run in Django shell:

```bash
python manage.py shell
```

```python
from your_app.models import Fertilizer

# Rename old generic names to match what Converter sends
Fertilizer.objects.filter(variant__iexact='organic').update(variant='Organic Standard')
Fertilizer.objects.filter(variant__iexact='nitrogen').update(variant='Nitrogen Rich')
Fertilizer.objects.filter(variant__iexact='potassium').update(variant='Potassium Boost')
```

### Step 2 — Fix update_stock to use case-insensitive matching

**File:** `your_app/views.py`

```python
@action(detail=False, methods=['post'])
def update_stock(self, request):
    variant = request.data.get('variant', '').strip()
    qty = float(request.data.get('quantity_add', 0))

    # Case-insensitive match so "Organic Standard" and "organic standard" both work
    obj = Fertilizer.objects.filter(variant__iexact=variant).first()
    if not obj:
        obj = Fertilizer.objects.create(variant=variant, quantity=0)

    obj.quantity += qty
    obj.save()
    return Response({'status': 'updated', 'new_quantity': obj.quantity})
```

### Step 3 — Ensure GET /api/fertilizers/ returns correct fields

**File:** `your_app/serializers.py`

```python
class FertilizerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Fertilizer
        fields = ['id', 'variant', 'quantity', 'updated_at']
```

The `variant` field must return the exact same strings that the Converter sends:
- `"Organic Standard"`
- `"Nitrogen Rich"`
- `"Potassium Boost"`