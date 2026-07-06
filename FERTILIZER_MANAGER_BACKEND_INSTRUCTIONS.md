# Fertilizer Manager Login Backend Instructions

## Current Problem

The Admin must create Fertilizer Manager login accounts.

Current live Swagger shows:

- `POST /register/` is documented for Providers, Buyers, and Workers.
- `POST /users/` supports `role="fertilizer_manager"` and `is_active`.
- `POST /users/` does not accept a password.
- There is no dedicated Fertilizer Manager account-creation endpoint.

An `is_active=True` manager profile can still fail login when it has no usable
Django-hashed password. The SimpleJWT message is commonly:

```text
No active account found with the given credentials
```

That message can mean the password is invalid/unusable even when `is_active`
is true.

## Required Endpoint

Create an Admin-only endpoint:

```http
POST /api/accounts/fertilizer-managers/
Authorization: Bearer <admin-token>
Content-Type: application/json
```

Request:

```json
{
  "email": "manager@example.com",
  "password": "Manager123",
  "name": "Manager Name",
  "phone": "9876543210",
  "address": "Facility address"
}
```

The endpoint must:

- Permit Admin users only.
- Force `role="fertilizer_manager"`.
- Force `sub_role=null`.
- Set `is_active=True`.
- Save the password using `set_password()` or `create_user()`.
- Reject duplicate emails.
- Return the created user without returning the password.

## Suggested Serializer

```python
from rest_framework import serializers
from .models import User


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
```

## Suggested View

```python
from rest_framework import generics
from rest_framework.permissions import IsAdminUser


class FertilizerManagerCreateView(generics.CreateAPIView):
    serializer_class = FertilizerManagerCreateSerializer
    permission_classes = [IsAdminUser]
```

Add its URL:

```python
path(
    "fertilizer-managers/",
    FertilizerManagerCreateView.as_view(),
    name="fertilizer-manager-create",
),
```

## Fix Existing Saina Account

The existing Saina account is active but likely has an unusable or missing
password. After confirming the correct email, reset it using Django:

```python
user = User.objects.get(email="saina@gmail.com")
user.role = "fertilizer_manager"
user.sub_role = None
user.is_active = True
user.set_password("NewSecurePassword123")
user.save()
```

Alternatively, delete Saina and recreate the account using the new Admin-only
endpoint.

## Login Response

After successful login, return:

```json
{
  "access": "...",
  "refresh": "...",
  "user": {
    "id": 20,
    "email": "manager@example.com",
    "name": "Manager Name",
    "role": "fertilizer_manager",
    "sub_role": null,
    "is_active": true
  }
}
```

## Required Tests

1. Non-admin users cannot create Fertilizer Managers.
2. Admin can create a Fertilizer Manager.
3. Password is hashed and `check_password()` returns true.
4. Created manager has `role="fertilizer_manager"`.
5. Created manager has `is_active=True`.
6. Created manager can obtain JWT access and refresh tokens.
7. Login response returns the correct manager role.
