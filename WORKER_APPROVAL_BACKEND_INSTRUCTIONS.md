# Worker Approval Backend Instructions

## Current Problem

The frontend is correctly connected to Django.

The current backend saves newly registered Driver and Helper accounts with:

```python
is_active = True
```

Therefore:

- They appear under **Active workers**, not **Pending approval**.
- Admin approval is bypassed.
- Pending approval count remains zero.

Swagger also shows that the login response user serializer does not include
`is_active`. It should be returned so the frontend can display the correct
account state.

## Required Workflow

1. Provider and Buyer registration:
   - Save with `is_active=True`.
   - Allow login immediately.

2. Worker registration:
   - Require `role="worker"`.
   - Require `sub_role="driver"` or `sub_role="helper"`.
   - Save with `is_active=False`.
   - Do not allow login until Admin approval.

3. Admin approval:
   - Admin updates the worker to `is_active=True`.
   - The worker can login after approval.

4. Admin rejection:
   - Either delete the worker or store a separate rejected status.

## Registration Serializer

In the registration serializer `create()` method, use Django's `create_user()`
or call `set_password()`. Never save the raw password directly.

```python
def create(self, validated_data):
    password = validated_data.pop("password")
    role = validated_data.get("role")
    sub_role = validated_data.get("sub_role")

    if role == "worker":
        if sub_role not in ["driver", "helper"]:
            raise serializers.ValidationError({
                "sub_role": "Worker sub-role must be driver or helper."
            })
        validated_data["is_active"] = False
    else:
        validated_data["is_active"] = True

    user = User(**validated_data)
    user.set_password(password)
    user.save()
    return user
```

Also reject `sub_role` for non-worker roles.

## Login Enforcement

Django/SimpleJWT must reject inactive workers. Do not manually allow inactive
users to receive access or refresh tokens.

```python
if not user.is_active:
    raise AuthenticationFailed("Your worker account is waiting for admin approval.")
```

The login response should include:

```json
{
  "access": "...",
  "refresh": "...",
  "user": {
    "id": 13,
    "email": "worker@example.com",
    "name": "Worker Name",
    "role": "worker",
    "sub_role": "helper",
    "is_active": true
  }
}
```

## User Serializer

Include `is_active` in the serializer used inside the login response:

```python
class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            "id", "email", "name", "phone", "role", "sub_role",
            "address", "is_active", "is_staff", "is_superuser",
        ]
        read_only_fields = ["is_staff", "is_superuser"]
```

## Admin Permissions

Only Admin must be allowed to list workers or change `is_active`.

```python
permission_classes = [IsAdminUser]
```

The existing endpoint can be used:

```http
PATCH /api/accounts/users/{worker_id}/
Content-Type: application/json
Authorization: Bearer <admin-access-token>

{
  "is_active": true
}
```

## Correct Existing Test Data

The existing six workers were created as active. Mark them inactive once:

```python
User.objects.filter(role="worker").update(is_active=False)
```

After this correction:

- All existing workers appear under **Pending approval**.
- They cannot login.
- Admin can approve Driver and Helper accounts individually.

Run this only after confirming which existing workers should require approval.

## Tests Required

Add backend tests for:

1. Registering a Provider creates an active user.
2. Registering a Buyer creates an active user.
3. Registering a Driver creates an inactive worker.
4. Registering a Helper creates an inactive worker.
5. An inactive worker cannot obtain JWT tokens.
6. Admin can approve a worker.
7. An approved worker can obtain JWT tokens.
8. Non-admin users cannot approve workers.
