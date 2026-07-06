from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from django.contrib.auth import get_user_model
from accounts.models import Recommendation, FertilizerStock, FertilizerStockRequest, Notification

User = get_user_model()

class AuthenticationTests(APITestCase):
    def setUp(self):
        # Create standard test users
        self.provider_data = {
            "email": "provider@test.com",
            "password": "password123",
            "name": "Test Provider",
            "role": "provider",
            "phone": "1234567890",
            "address": "123 Waste Street"
        }
        self.buyer_data = {
            "email": "buyer@test.com",
            "password": "password123",
            "name": "Test Buyer",
            "role": "buyer",
            "phone": "9876543210",
            "address": "456 Market Road"
        }
        self.worker_driver_data = {
            "email": "driver@test.com",
            "password": "password123",
            "name": "Test Driver",
            "role": "worker",
            "sub_role": "driver",
            "phone": "5555555555"
        }
        self.worker_helper_data = {
            "email": "helper@test.com",
            "password": "password123",
            "name": "Test Helper",
            "role": "worker",
            "sub_role": "helper",
            "phone": "4444444444"
        }
        
        # Seed admin user via manager
        self.admin_user = User.objects.create_superuser(
            email="admin@gmail.com",
            password="admin123",
            name="System Admin",
            phone="0000000000",
            role="admin"
        )

    def test_registration_successful(self):
        """Test registration of a provider, buyer, driver worker, and helper worker."""
        url = reverse('register')
        
        # Test registering provider (Waste Provider)
        response = self.client.post(url, self.provider_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['user']['email'], self.provider_data['email'])
        self.assertEqual(response.data['user']['role'], 'provider')
        self.assertEqual(response.data['user']['address'], self.provider_data['address'])
        self.assertIsNone(response.data['user']['sub_role'])  # non-workers should not have a sub_role
        
        # Test registering buyer
        response = self.client.post(url, self.buyer_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['user']['email'], self.buyer_data['email'])
        self.assertEqual(response.data['user']['role'], 'buyer')
        
        # Test registering worker - driver
        response = self.client.post(url, self.worker_driver_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['user']['role'], 'worker')
        self.assertEqual(response.data['user']['sub_role'], 'driver')

        # Test registering worker - helper
        response = self.client.post(url, self.worker_helper_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['user']['role'], 'worker')
        self.assertEqual(response.data['user']['sub_role'], 'helper')

    def test_registration_duplicate_email(self):
        """Test that registering with an already registered email returns 'already registered'."""
        url = reverse('register')
        # Register once
        self.client.post(url, self.provider_data, format='json')
        # Register again with the same data
        response = self.client.post(url, self.provider_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("email", response.data)
        self.assertEqual(response.data["email"][0], "already registered")

    def test_registration_worker_missing_sub_role(self):
        """Test that registering as a worker without sub_role fails."""
        url = reverse('register')
        bad_worker_data = {
            "email": "badworker@test.com",
            "password": "password123",
            "name": "Bad Worker",
            "role": "worker"
            # Missing sub_role
        }
        response = self.client.post(url, bad_worker_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("sub_role", response.data)

    def test_registration_worker_invalid_sub_role(self):
        """Test that registering as a worker with an invalid sub_role fails."""
        url = reverse('register')
        bad_worker_data = {
            "email": "badworker@test.com",
            "password": "password123",
            "name": "Bad Worker",
            "role": "worker",
            "sub_role": "manager"  # Invalid sub-role
        }
        response = self.client.post(url, bad_worker_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("sub_role", response.data)

    def test_registration_invalid_role(self):
        """Test that registering as an admin is rejected."""
        url = reverse('register')
        admin_reg_data = {
            "email": "fakeadmin@test.com",
            "password": "password123",
            "name": "Fake Admin",
            "role": "admin"
        }
        response = self.client.post(url, admin_reg_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("role", response.data)

    def test_login_successful(self):
        """Test logging in with email and password to receive JWT tokens."""
        register_url = reverse('register')
        self.client.post(register_url, self.provider_data, format='json')
        
        login_url = reverse('login')
        login_data = {
            "email": self.provider_data["email"],
            "password": self.provider_data["password"]
        }
        response = self.client.post(login_url, login_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)
        self.assertEqual(response.data['user']['email'], self.provider_data['email'])
        self.assertEqual(response.data['user']['role'], 'provider')

    def test_profile_retrieval(self):
        """Test retrieving profile using JWT Authorization Header."""
        register_url = reverse('register')
        self.client.post(register_url, self.provider_data, format='json')
        
        login_url = reverse('login')
        login_data = {
            "email": self.provider_data["email"],
            "password": self.provider_data["password"]
        }
        login_response = self.client.post(login_url, login_data, format='json')
        access_token = login_response.data['access']
        
        profile_url = reverse('profile')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {access_token}')
        response = self.client.get(profile_url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['email'], self.provider_data['email'])
        self.assertEqual(response.data['role'], 'provider')
        self.assertEqual(response.data['address'], self.provider_data['address'])


from accounts.models import VegetablePrice, PickupTask, Order, ProviderPayment, FertilizerStock, WasteToFertilizerBatch, SupportTicket, Notification, WasteVerification, WasteDispute

class AdminFeaturesTests(APITestCase):
    def setUp(self):
        # Create different roles of users
        self.admin = User.objects.create_superuser(
            email="admin@gmail.com",
            password="admin123",
            name="System Admin",
            phone="0000000000",
            role="admin"
        )
        self.provider = User.objects.create_user(
            email="provider@gmail.com",
            password="password123",
            name="Provider Test",
            role="provider"
        )
        self.buyer = User.objects.create_user(
            email="buyer@gmail.com",
            password="password123",
            name="Buyer Test",
            role="buyer"
        )
        self.driver = User.objects.create_user(
            email="driver@gmail.com",
            password="password123",
            name="Driver Test",
            role="worker",
            sub_role="driver"
        )
        self.helper = User.objects.create_user(
            email="helper@gmail.com",
            password="password123",
            name="Helper Test",
            role="worker",
            sub_role="helper"
        )

        # Login and obtain tokens
        self.admin_token = self.get_token(self.admin)
        self.provider_token = self.get_token(self.provider)
        self.buyer_token = self.get_token(self.buyer)
        self.driver_token = self.get_token(self.driver)

    def get_token(self, user):
        login_url = reverse('login')
        response = self.client.post(login_url, {"email": user.email, "password": "password123" if user != self.admin else "admin123"})
        return response.data['access']

    def test_vegetable_price_crud(self):
        """Test CRUD on Vegetable Prices."""
        # Non-admin cannot create
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.provider_token}')
        url = reverse('vegetable-list')
        response = self.client.post(url, {"name": "Tomato", "price_per_kg": 15.50})
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        # Admin can create
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        response = self.client.post(url, {"name": "Tomato", "price_per_kg": 15.50})
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(float(response.data['waste_price_per_kg']), 1.94)
        self.assertEqual(VegetablePrice.objects.count(), 1)
        tomato = VegetablePrice.objects.first()
        self.assertEqual(float(tomato.price_per_kg), 15.50)

        # Admin can update
        detail_url = reverse('vegetable-detail', kwargs={'pk': tomato.id})
        response = self.client.patch(detail_url, {"price_per_kg": 18.00})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(float(response.data['waste_price_per_kg']), 2.25)
        tomato.refresh_from_db()
        self.assertEqual(float(tomato.price_per_kg), 18.00)

    def test_pickup_task_assignment(self):
        """Test Pickup Task creation, assignment, and progress."""
        # 1. Provider creates a pickup request
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.provider_token}')
        url = reverse('pickup-task-list')
        response = self.client.post(url, {
            "waste_type": "Cabbage waste",
            "estimated_quantity": 50.00,
            "description": "50kg cabbage leaves ready to collect"
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        task_id = response.data['id']

        # 2. Driver attempts to assign driver/helper (should be rejected with 404 since unassigned tasks are hidden from workers)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.driver_token}')
        detail_url = reverse('pickup-task-detail', kwargs={'pk': task_id})
        response = self.client.patch(detail_url, {
            "driver": self.driver.id,
            "helper": self.helper.id
        })
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

        # 3. Admin assigns driver and helper
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        response = self.client.patch(detail_url, {
            "driver": self.driver.id,
            "helper": self.helper.id
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        task = PickupTask.objects.get(id=task_id)
        self.assertEqual(task.status, 'assigned')
        self.assertEqual(task.driver, self.driver)
        self.assertEqual(task.helper, self.helper)

        # Verify provider notification
        prov_notif = Notification.objects.filter(recipient=self.provider, notification_type='worker_assigned')
        self.assertTrue(prov_notif.exists())
        
        # Verify driver notification
        driver_notif = Notification.objects.filter(recipient=self.driver, notification_type='worker_assigned')
        self.assertTrue(driver_notif.exists())
        self.assertIn("assigned as Driver", driver_notif.first().message)
        
        # Verify helper notification
        helper_notif = Notification.objects.filter(recipient=self.helper, notification_type='worker_assigned')
        self.assertTrue(helper_notif.exists())
        self.assertIn("assigned as Helper", helper_notif.first().message)

        # 4. Driver attempts to modify helper assignment (should be rejected with 403)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.driver_token}')
        response = self.client.patch(detail_url, {
            "helper": self.admin.id
        })
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        # 5. Driver updates status to in_progress
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.driver_token}')
        response = self.client.patch(detail_url, {"status": "in_progress"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        task.refresh_from_db()
        self.assertEqual(task.status, 'in_progress')

        # 5. Driver updates status to completed and specifies actual weight
        response = self.client.patch(detail_url, {
            "status": "completed",
            "actual_quantity_collected": 52.50
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        task.refresh_from_db()
        self.assertEqual(task.status, 'completed')
        self.assertEqual(float(task.actual_quantity_collected), 52.50)

    def test_order_creation_and_auto_price(self):
        """Test Order creation and total price calculation."""
        # Setup fertilizer stock
        fertilizer = FertilizerStock.objects.create(name="Tomato Fertilizer", quantity_kg=100.00, price_per_kg=20.00)

        # Buyer creates order
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer_token}')
        url = reverse('order-list')
        response = self.client.post(url, {
            "fertilizer": fertilizer.id,
            "quantity": 10.00,
            "delivery_address": "123 Eco Road"
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        order_id = response.data['id']
        self.assertEqual(float(response.data['total_price']), 200.00)
        self.assertEqual(response.data['delivery_address'], "123 Eco Road")
        
        # Verify stock was deducted: 100 - 10 = 90
        fertilizer.refresh_from_db()
        self.assertEqual(float(fertilizer.quantity_kg), 90.00)

        # Buyer can cancel pending order
        detail_url = reverse('order-detail', kwargs={'pk': order_id})
        response = self.client.patch(detail_url, {"status": "cancelled"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        order = Order.objects.get(id=order_id)
        self.assertEqual(order.status, 'cancelled')
        
        # Verify stock was refunded: 90 + 10 = 100
        fertilizer.refresh_from_db()
        self.assertEqual(float(fertilizer.quantity_kg), 100.00)

    def test_reports(self):
        """Test the reports API endpoint is restricted to admin and returns valid data."""
        # Non-admin access rejected
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.provider_token}')
        url = reverse('admin_reports')
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        # Setup complete pickup and order
        fertilizer = FertilizerStock.objects.create(name="Tomato Fertilizer", quantity_kg=50.00, price_per_kg=10.00)
        
        # Complete task
        PickupTask.objects.create(
            provider=self.provider,
            driver=self.driver,
            helper=self.helper,
            status='completed',
            estimated_quantity=10,
            actual_quantity_collected=12.5,
            waste_type="Tomato waste"
        )

        # Active task
        PickupTask.objects.create(
            provider=self.provider,
            driver=self.driver,
            helper=self.helper,
            status='assigned',
            estimated_quantity=15,
            waste_type="Potato waste"
        )

        # Complete order
        Order.objects.create(
            buyer=self.buyer,
            fertilizer=fertilizer,
            quantity=5,
            total_price=50.00,
            status='completed'
        )

        # Fetch report
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("waste_collected", response.data)
        self.assertIn("orders", response.data)
        self.assertIn("workers_assignment", response.data)

        self.assertEqual(response.data["waste_collected"]["total_waste_collected_kg"], 12.5)
        self.assertEqual(response.data["orders"]["total_revenue"], 50.00)
        
        # Driver assignment check
        driver_report = next(w for w in response.data["workers_assignment"] if w["id"] == self.driver.id)
        self.assertEqual(driver_report["active_tasks_count"], 1)
        self.assertEqual(driver_report["completed_tasks_count"], 1)

    def test_register_fertilizer_manager(self):
        """Test registration of a Fertilizer Manager."""
        url = reverse('register')
        reg_data = {
            "email": "fert_manager@test.com",
            "password": "password123",
            "name": "Fertilizer Manager Test",
            "role": "Fertilizer Manager",
            "phone": "9999999999"
        }
        response = self.client.post(url, reg_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['user']['role'], 'fertilizer_manager')

    def test_provider_payment_crud(self):
        """Test Provider payment CRUD and role-based access rules."""
        # 1. Admin creates a payment for the provider
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        url = reverse('provider-payment-list')
        response = self.client.post(url, {
            "provider": self.provider.id,
            "amount": 1200.50,
            "notes": "May Salary"
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        payment_id = response.data['id']
        self.assertEqual(response.data['status'], 'pending')
        self.assertIsNone(response.data['paid_at'])

        # 2. Provider checks their payments (should see the payment)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.provider_token}')
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(float(response.data[0]['amount']), 1200.50)

        # 3. Provider attempts to create a payment (should be forbidden)
        response = self.client.post(url, {
            "provider": self.provider.id,
            "amount": 5000.00
        })
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        # 4. Provider attempts to mark payment as paid (should be forbidden)
        detail_url = reverse('provider-payment-detail', kwargs={'pk': payment_id})
        response = self.client.patch(detail_url, {"status": "paid"})
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        # 5. Admin updates payment to Paid
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        response = self.client.patch(detail_url, {"status": "paid"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'paid')
        self.assertIsNotNone(response.data['paid_at'])

    def test_user_management_by_admin(self):
        """Test Admin managing users/workers."""
        # Provider cannot access users CRUD
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.provider_token}')
        url = reverse('user-list')
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        # Admin can view users list
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        # Should contain seeded users (admin, provider, buyer, driver, helper)
        self.assertGreaterEqual(len(response.data), 5)

        # Admin can create a new user with a password
        response = self.client.post(url, {
            "email": "new_worker@test.com",
            "name": "New Worker",
            "role": "worker",
            "sub_role": "driver",
            "phone": "123456",
            "password": "workerpassword123"
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        new_user_id = response.data['id']

        # Verify new user can authenticate with the set password
        created_user = get_user_model().objects.get(id=new_user_id)
        self.assertTrue(created_user.check_password("workerpassword123"))

        # Admin can update the user's password
        detail_url = reverse('user-detail', kwargs={'pk': new_user_id})
        response = self.client.patch(detail_url, {"name": "Updated Worker Name", "password": "newworkerpassword789"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['name'], "Updated Worker Name")
        created_user.refresh_from_db()
        self.assertTrue(created_user.check_password("newworkerpassword789"))

    def test_fertilizer_stock_crud(self):
        """Test Fertilizer Stock CRUD operations by role."""
        # 1. Non-admin / non-manager cannot create stock
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.provider_token}')
        url = reverse('fertilizer-stock-list')
        response = self.client.post(url, {
            "name": "Organic Compost",
            "quantity_kg": 100.00,
            "price_per_kg": 5.00
        })
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        # 2. Admin can create stock
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        response = self.client.post(url, {
            "name": "Organic Compost",
            "quantity_kg": 100.00,
            "price_per_kg": 5.00
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        stock_id = response.data['id']

        # 3. Provider cannot view stock (403 Forbidden is expected)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.provider_token}')
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_order_delivery_workflow(self):
        """Test Order Delivery status tracking and Driver assignments."""
        # Setup fertilizer stock and order
        fertilizer = FertilizerStock.objects.create(name="Tomato Fertilizer", quantity_kg=50.00, price_per_kg=10.00)
        order = Order.objects.create(
            buyer=self.buyer,
            fertilizer=fertilizer,
            quantity=5,
            status='completed'
        )

        # 1. Admin assigns delivery driver to the order
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        detail_url = reverse('order-detail', kwargs={'pk': order.id})
        response = self.client.patch(detail_url, {
            "delivery_driver": self.driver.id
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['delivery_driver'], self.driver.id)
        self.assertEqual(response.data['delivery_status'], 'pending')

        # 2. Driver logs in and retrieves their delivery tasks
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.driver_token}')
        url = reverse('order-list')
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1) # Driver sees the assigned order
        self.assertEqual(response.data[0]['id'], order.id)

        # 3. Driver updates delivery status to out_for_delivery
        detail_url = reverse('order-detail', kwargs={'pk': order.id})
        response = self.client.patch(detail_url, {
            "delivery_status": "out_for_delivery"
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['delivery_status'], 'out_for_delivery')

        # 4. Driver attempts to change total_price (should be forbidden)
        response = self.client.patch(detail_url, {
            "total_price": 5.00
        })
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_worker_approval_workflow(self):
        """Test that registering a worker creates them as inactive, rejecting login, until approved."""
        # 1. Register a worker (should be is_active=False by default)
        url = reverse('register')
        reg_data = {
            "email": "pending_worker@test.com",
            "password": "password123",
            "name": "Pending Worker",
            "role": "Worker",
            "sub_role": "driver"
        }
        response = self.client.post(url, reg_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        # Note: the registration response has a Custom RegisterView. We can verify via login or directly from database.
        pending_user = get_user_model().objects.get(email="pending_worker@test.com")
        self.assertFalse(pending_user.is_active)

        # 2. Register a buyer (should be active by default)
        buyer_data = {
            "email": "active_buyer@test.com",
            "password": "password123",
            "name": "Active Buyer",
            "role": "Buyer"
        }
        response = self.client.post(url, buyer_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        buyer_user = get_user_model().objects.get(email="active_buyer@test.com")
        self.assertTrue(buyer_user.is_active)

        # 3. Attempt login as inactive worker (should be rejected with custom message)
        login_url = reverse('login')
        response = self.client.post(login_url, {
            "email": "pending_worker@test.com",
            "password": "password123"
        })
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertIn("detail", response.data)
        
        detail_msg = response.data["detail"][0] if isinstance(response.data["detail"], list) else response.data["detail"]
        self.assertEqual(detail_msg, "Your worker account is waiting for admin approval.")

        # 4. Admin approves the worker account (is_active = True)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        user_detail_url = reverse('user-detail', kwargs={'pk': pending_user.id})
        response = self.client.patch(user_detail_url, {"is_active": True})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data['is_active'])

        # 5. Worker logs in successfully after approval
        self.client.credentials()  # Reset credentials
        response = self.client.post(login_url, {
            "email": "pending_worker@test.com",
            "password": "password123"
        })
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data['user']['is_active'])


class WorkerApprovalWorkflowTests(APITestCase):
    def setUp(self):
        # Create an admin user
        self.admin = User.objects.create_superuser(
            email="admin@test.com",
            password="admin123",
            name="System Admin",
            role="admin"
        )
        
        # Create a non-admin user (e.g., a buyer)
        self.buyer = User.objects.create_user(
            email="buyer@test.com",
            password="password123",
            name="Buyer Test",
            role="buyer"
        )
        
        self.register_url = reverse('register')
        self.login_url = reverse('login')

    def test_register_provider_active(self):
        """1. Registering a Provider creates an active user."""
        provider_data = {
            "email": "new_provider@test.com",
            "password": "password123",
            "name": "New Provider",
            "role": "provider"
        }
        response = self.client.post(self.register_url, provider_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(email=provider_data["email"])
        self.assertTrue(user.is_active)

    def test_register_buyer_active(self):
        """2. Registering a Buyer creates an active user."""
        buyer_data = {
            "email": "new_buyer@test.com",
            "password": "password123",
            "name": "New Buyer",
            "role": "buyer"
        }
        response = self.client.post(self.register_url, buyer_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(email=buyer_data["email"])
        self.assertTrue(user.is_active)

    def test_register_driver_inactive(self):
        """3. Registering a Driver creates an inactive worker."""
        driver_data = {
            "email": "new_driver@test.com",
            "password": "password123",
            "name": "New Driver",
            "role": "worker",
            "sub_role": "driver"
        }
        response = self.client.post(self.register_url, driver_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(email=driver_data["email"])
        self.assertFalse(user.is_active)

    def test_register_helper_inactive(self):
        """4. Registering a Helper creates an inactive worker."""
        helper_data = {
            "email": "new_helper@test.com",
            "password": "password123",
            "name": "New Helper",
            "role": "worker",
            "sub_role": "helper"
        }
        response = self.client.post(self.register_url, helper_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(email=helper_data["email"])
        self.assertFalse(user.is_active)

    def test_inactive_worker_cannot_login(self):
        """5. An inactive worker cannot obtain JWT tokens."""
        worker = User.objects.create_user(
            email="inactive_worker@test.com",
            password="password123",
            name="Inactive Worker",
            role="worker",
            sub_role="driver",
            is_active=False
        )
        response = self.client.post(self.login_url, {
            "email": worker.email,
            "password": "password123"
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertNotIn("access", response.data)
        self.assertNotIn("refresh", response.data)
        
        detail_msg = response.data["detail"] if isinstance(response.data["detail"], str) else response.data["detail"][0]
        self.assertEqual(detail_msg, "Your worker account is waiting for admin approval.")

    def test_admin_can_approve_worker(self):
        """6. Admin can approve a worker."""
        worker = User.objects.create_user(
            email="inactive_worker@test.com",
            password="password123",
            name="Inactive Worker",
            role="worker",
            sub_role="driver",
            is_active=False
        )
        admin_login_resp = self.client.post(self.login_url, {
            "email": self.admin.email,
            "password": "admin123"
        }, format='json')
        self.assertEqual(admin_login_resp.status_code, status.HTTP_200_OK)
        admin_token = admin_login_resp.data["access"]
        
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {admin_token}')
        user_detail_url = reverse('user-detail', kwargs={'pk': worker.id})
        response = self.client.patch(user_detail_url, {"is_active": True}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        worker.refresh_from_db()
        self.assertTrue(worker.is_active)

    def test_approved_worker_can_login(self):
        """7. An approved worker can obtain JWT tokens."""
        worker = User.objects.create_user(
            email="active_worker@test.com",
            password="password123",
            name="Active Worker",
            role="worker",
            sub_role="driver",
            is_active=True
        )
        response = self.client.post(self.login_url, {
            "email": worker.email,
            "password": "password123"
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)
        self.assertEqual(response.data["user"]["is_active"], True)

    def test_non_admin_cannot_approve_worker(self):
        """8. Non-admin users cannot approve workers."""
        worker = User.objects.create_user(
            email="inactive_worker@test.com",
            password="password123",
            name="Inactive Worker",
            role="worker",
            sub_role="driver",
            is_active=False
        )
        buyer_login_resp = self.client.post(self.login_url, {
            "email": self.buyer.email,
            "password": "password123"
        }, format='json')
        buyer_token = buyer_login_resp.data["access"]
        
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {buyer_token}')
        user_detail_url = reverse('user-detail', kwargs={'pk': worker.id})
        response = self.client.patch(user_detail_url, {"is_active": True}, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        worker.refresh_from_db()
        self.assertFalse(worker.is_active)

    def test_reject_sub_role_for_non_worker(self):
        """9. Reject sub_role for non-worker roles."""
        provider_data = {
            "email": "invalid_provider@test.com",
            "password": "password123",
            "name": "Invalid Provider",
            "role": "provider",
            "sub_role": "driver"
        }
        response = self.client.post(self.register_url, provider_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("sub_role", response.data)


class FertilizerManagerCreationTests(APITestCase):
    def setUp(self):
        # Admin user
        self.admin = User.objects.create_superuser(
            email="admin@test.com",
            password="admin123",
            name="System Admin",
            role="admin"
        )
        # Non-admin user (e.g. buyer or provider)
        self.buyer = User.objects.create_user(
            email="buyer@test.com",
            password="password123",
            name="Buyer Test",
            role="buyer"
        )
        self.create_url = reverse('fertilizer-manager-create')
        self.login_url = reverse('login')

    def test_non_admin_cannot_create_fertilizer_manager(self):
        """1. Non-admin users cannot create Fertilizer Managers."""
        # Login non-admin
        login_resp = self.client.post(self.login_url, {"email": self.buyer.email, "password": "password123"})
        token = login_resp.data["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

        manager_data = {
            "email": "manager@test.com",
            "password": "ManagerPassword123",
            "name": "Manager Name",
            "phone": "9876543210",
            "address": "Facility address"
        }
        response = self.client.post(self.create_url, manager_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_can_create_fertilizer_manager_with_expected_fields(self):
        """
        2. Admin can create a Fertilizer Manager.
        3. Password is hashed and check_password() returns true.
        4. Created manager has role="fertilizer_manager".
        5. Created manager has is_active=True.
        """
        # Login admin
        login_resp = self.client.post(self.login_url, {"email": self.admin.email, "password": "admin123"})
        token = login_resp.data["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

        manager_data = {
            "email": "manager@test.com",
            "password": "ManagerPassword123",
            "name": "Manager Name",
            "phone": "9876543210",
            "address": "Facility address"
        }
        response = self.client.post(self.create_url, manager_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["email"], "manager@test.com")
        self.assertNotIn("password", response.data) # Return user without returning password

        # Fetch from database
        user = User.objects.get(email="manager@test.com")
        self.assertEqual(user.role, "fertilizer_manager")
        self.assertIsNone(user.sub_role)
        self.assertTrue(user.is_active)
        self.assertTrue(user.check_password("ManagerPassword123"))

    def test_created_manager_can_login(self):
        """
        6. Created manager can obtain JWT access and refresh tokens.
        7. Login response returns the correct manager role.
        """
        # Admin creates manager
        login_resp = self.client.post(self.login_url, {"email": self.admin.email, "password": "admin123"})
        token = login_resp.data["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

        manager_data = {
            "email": "manager@test.com",
            "password": "ManagerPassword123",
            "name": "Manager Name",
            "phone": "9876543210",
            "address": "Facility address"
        }
        self.client.post(self.create_url, manager_data, format='json')

        # Try logging in as the manager
        self.client.credentials() # Clear credentials
        login_response = self.client.post(self.login_url, {
            "email": "manager@test.com",
            "password": "ManagerPassword123"
        }, format='json')
        self.assertEqual(login_response.status_code, status.HTTP_200_OK)
        self.assertIn("access", login_response.data)
        self.assertIn("refresh", login_response.data)
        self.assertEqual(login_response.data["user"]["role"], "fertilizer_manager")
        self.assertIsNone(login_response.data["user"]["sub_role"])
        self.assertTrue(login_response.data["user"]["is_active"])


class MultipleWasteDetailsTests(APITestCase):
    def setUp(self):
        # Create users
        self.admin = User.objects.create_superuser(
            email="admin@gmail.com",
            password="admin123",
            name="System Admin",
            role="admin"
        )
        self.provider = User.objects.create_user(
            email="provider@gmail.com",
            password="password123",
            name="Provider Test",
            role="provider"
        )
        self.driver = User.objects.create_user(
            email="driver@gmail.com",
            password="password123",
            name="Driver Test",
            role="worker",
            sub_role="driver",
            is_active=True
        )
        self.helper = User.objects.create_user(
            email="helper@gmail.com",
            password="password123",
            name="Helper Test",
            role="worker",
            sub_role="helper",
            is_active=True
        )

        # Set up vegetable prices for calculations
        VegetablePrice.objects.create(name="Tomato", price_per_kg=20.00)
        VegetablePrice.objects.create(name="Potato", price_per_kg=10.00)
        VegetablePrice.objects.create(name="Cabbage", price_per_kg=30.00)

        # Login tokens
        self.admin_token = self.get_token(self.admin, "admin123")
        self.provider_token = self.get_token(self.provider, "password123")
        self.driver_token = self.get_token(self.driver, "password123")

    def get_token(self, user, password):
        login_url = reverse('login')
        response = self.client.post(login_url, {"email": user.email, "password": password})
        return response.data['access']

    def test_create_pickup_task_with_multiple_items(self):
        """Test that a provider can create a pickup task with multiple waste items."""
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.provider_token}')
        url = reverse('pickup-task-list')
        data = {
            "description": "Weekly organic waste",
            "items": [
                {"waste_name": "Tomato Waste", "estimated_quantity": 10.50},
                {"waste_name": "Potato Waste", "estimated_quantity": 15.00}
            ]
        }
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(float(response.data['estimated_quantity']), 25.50)
        self.assertEqual(response.data['waste_type'], "Tomato Waste, Potato Waste")
        self.assertEqual(len(response.data['items']), 2)
        
        # Verify prices (Tomato waste price is 20 * 0.125 = 2.50, Potato waste price is 10 * 0.125 = 1.25)
        # Tomato Waste est price = 10.50 * 2.50 = 26.25
        # Potato Waste est price = 15.00 * 1.25 = 18.75
        # Total task estimated price = 45.00
        items = response.data['items']
        self.assertEqual(float(items[0]['estimated_price']), 26.25)
        self.assertEqual(float(items[1]['estimated_price']), 18.75)
        self.assertEqual(float(items[0]['waste_price_per_kg']), 2.50)
        self.assertEqual(float(items[1]['waste_price_per_kg']), 1.25)
        self.assertEqual(float(response.data['estimated_price']), 45.00)
        self.assertEqual(float(response.data['price']), 45.00)
        self.assertEqual(float(response.data['waste_price_per_kg']), 2.50)

    def test_worker_can_update_items_collected_quantity(self):
        """Test that an assigned worker can update the actual collected quantities of the items."""
        # Admin creates task and assigns workers
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        url = reverse('pickup-task-list')
        data = {
            "provider": self.provider.id,
            "driver": self.driver.id,
            "helper": self.helper.id,
            "description": "Weekly organic waste",
            "items": [
                {"waste_name": "Tomato Waste", "estimated_quantity": 10.00},
                {"waste_name": "Potato Waste", "estimated_quantity": 15.00}
            ]
        }
        response = self.client.post(url, data, format='json')
        task_id = response.data['id']

        # Worker logs in and updates actual quantities
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.driver_token}')
        detail_url = reverse('pickup-task-detail', kwargs={'pk': task_id})
        update_data = {
            "status": "completed",
            "items": [
                {"waste_name": "Tomato Waste", "estimated_quantity": 10.00, "actual_quantity_collected": 9.50},
                {"waste_name": "Potato Waste", "estimated_quantity": 15.00, "actual_quantity_collected": 15.50}
            ]
        }
        response = self.client.patch(detail_url, update_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(float(response.data['actual_quantity_collected']), 25.00)
        self.assertEqual(response.data['status'], 'completed')
        
        # Verify actual prices:
        # Tomato Waste actual price = 9.50 * 2.50 = 23.75
        # Potato Waste actual price = 15.50 * 1.25 = 19.375
        # Total actual price = 43.125
        items = response.data['items']
        self.assertEqual(float(items[0]['actual_price']), 23.75)
        self.assertEqual(float(items[1]['actual_price']), 19.375)
        self.assertEqual(float(items[0]['waste_price_per_kg']), 2.50)
        self.assertEqual(float(items[1]['waste_price_per_kg']), 1.25)
        self.assertEqual(float(response.data['actual_price']), 43.125)
        self.assertEqual(float(response.data['price']), 43.125)
        self.assertEqual(float(response.data['waste_price_per_kg']), 2.50)

    def test_create_pickup_task_without_items_backwards_compatible(self):
        """Test creating a pickup task without items (flat waste_type and estimated_quantity)."""
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.provider_token}')
        url = reverse('pickup-task-list')
        data = {
            "waste_type": "Cabbage Waste",
            "estimated_quantity": 30.00,
            "description": "Only cabbage"
        }
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['waste_type'], "Cabbage Waste")
        self.assertEqual(float(response.data['estimated_quantity']), 30.00)
        self.assertEqual(len(response.data['items']), 0)
        
        # Cabbage Waste price is 30 * 0.125 = 3.75
        # Total estimated price = 30 * 3.75 = 112.50
        self.assertEqual(float(response.data['estimated_price']), 112.50)
        self.assertEqual(float(response.data['price']), 112.50)
        self.assertEqual(float(response.data['waste_price_per_kg']), 3.75)


class FertilizerManagerModuleTests(APITestCase):
    def setUp(self):
        # Create Fertilizer Manager
        self.manager = User.objects.create_user(
            email="manager@fertilizer.com",
            password="password123",
            name="Fertilizer Manager",
            role="fertilizer_manager",
            is_active=True
        )
        self.provider = User.objects.create_user(
            email="provider@test.com",
            password="password123",
            name="Provider Test",
            role="provider"
        )
        self.buyer = User.objects.create_user(
            email="buyer@test.com",
            password="password123",
            name="Buyer Test",
            role="buyer"
        )
        self.driver = User.objects.create_user(
            email="driver@test.com",
            password="password123",
            name="Driver Test",
            role="worker",
            sub_role="driver",
            is_active=True
        )
        
        # Setup fertilizer stock
        self.fertilizer = FertilizerStock.objects.create(name="Tomato Fertilizer", quantity_kg=100.00, price_per_kg=10.00)
        
        # Complete Pickup Task
        self.pickup_task = PickupTask.objects.create(
            provider=self.provider,
            status="completed",
            waste_type="Tomato Waste",
            estimated_quantity=10.00,
            actual_quantity_collected=12.00
        )
        
        # Active Order
        self.order = Order.objects.create(
            buyer=self.buyer,
            fertilizer=self.fertilizer,
            quantity=5.00,
            status="pending"
        )
        
        self.login_url = reverse('login')
        self.manager_token = self.get_token(self.manager)
        self.buyer_token = self.get_token(self.buyer)

    def get_token(self, user):
        response = self.client.post(self.login_url, {"email": user.email, "password": "password123"})
        return response.data['access']

    def test_manager_can_list_completed_pickup_tasks(self):
        """Fertilizer Manager can view completed PickupTasks."""
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.manager_token}')
        url = reverse('pickup-task-list')
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        # Should return the completed task we set up
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]['id'], self.pickup_task.id)

    def test_manager_can_convert_waste(self):
        """Fertilizer Manager can convert completed waste to fertilizer stock."""
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.manager_token}')
        url = reverse('pickup-task-detail', kwargs={'pk': self.pickup_task.id}) + "convert/"
        response = self.client.post(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['fertilizer_name'], "Tomato Fertilizer")
        self.assertEqual(response.data['waste_processed_kg'], 12.00)
        self.assertEqual(response.data['fertilizer_produced_kg'], 6.00) # 50% conversion
        
        # Verify database entities
        self.pickup_task.refresh_from_db()
        self.assertTrue(self.pickup_task.is_converted)
        
        stock = FertilizerStock.objects.get(name="Tomato Fertilizer")
        # setUp creates 100 kg stock; the Order in setUp auto-deducts 5 kg → 95 kg.
        # Waste conversion adds 6 kg (50% of 12 kg) → 95 + 6 = 101 kg expected.
        self.assertEqual(float(stock.quantity_kg), 101.0)
        
        # Verify BatchContribution was created and linked correctly
        from accounts.models import BatchContribution
        contribution = BatchContribution.objects.filter(pickup_task=self.pickup_task).first()
        self.assertIsNotNone(contribution)
        self.assertEqual(contribution.provider, self.pickup_task.provider)
        self.assertEqual(float(contribution.verified_quantity_kg), 12.00)

        # Try to convert again should fail
        response2 = self.client.post(url)
        self.assertEqual(response2.status_code, status.HTTP_400_BAD_REQUEST)

    def test_manager_order_fulfillment(self):
        """Fertilizer Manager can see and update/fulfill orders."""
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.manager_token}')
        url = reverse('order-list')
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        
        # Update order status & assign driver
        detail_url = reverse('order-detail', kwargs={'pk': self.order.id})
        update_data = {
            "status": "completed",
            "delivery_driver": self.driver.id
        }
        patch_response = self.client.patch(detail_url, update_data, format='json')
        self.assertEqual(patch_response.status_code, status.HTTP_200_OK)
        
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, "completed")
        self.assertEqual(self.order.delivery_driver, self.driver)

    def test_support_tickets_flow(self):
        """Support tickets lifecycle: User submits, Manager responds and resolves."""
        # 1. User submits ticket
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer_token}')
        url = reverse('support-ticket-list')
        ticket_data = {
            "subject": "Missing order",
            "message": "My order has not arrived yet."
        }
        response = self.client.post(url, ticket_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        ticket_id = response.data['id']
        
        # 2. Manager views all tickets
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.manager_token}')
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]['id'], ticket_id)
        
        # 3. Manager responds and resolves ticket
        detail_url = reverse('support-ticket-detail', kwargs={'pk': ticket_id})
        reply_data = {
            "admin_response": "We will dispatch it shortly.",
            "status": "resolved"
        }
        response = self.client.patch(detail_url, reply_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Verify ticket details
        ticket = SupportTicket.objects.get(id=ticket_id)
        self.assertEqual(ticket.status, "resolved")
        self.assertEqual(ticket.admin_response, "We will dispatch it shortly.")


class WorkerModuleTests(APITestCase):
    def setUp(self):
        from accounts.models import Leave, PickupTask, FertilizerStock, Order
        self.login_url = reverse('login')
        self.register_url = reverse('register')
        
        # Create an admin user
        self.admin = User.objects.create_superuser(
            email="admin_worker_test@gmail.com",
            password="password123",
            name="Admin User",
            role="admin"
        )
        # Create a Driver worker
        self.driver = User.objects.create_user(
            email="driver_worker_test@worker.com",
            password="password123",
            name="Driver Worker",
            role="worker",
            sub_role="driver",
            is_active=True
        )
        # Create a Helper worker
        self.helper = User.objects.create_user(
            email="helper_worker_test@worker.com",
            password="password123",
            name="Helper Worker",
            role="worker",
            sub_role="helper",
            is_active=True
        )
        # Create a Provider
        self.provider = User.objects.create_user(
            email="provider_worker_test@test.com",
            password="password123",
            name="Provider Test",
            role="provider"
        )
        # Create a Pickup Task assigned to driver and helper
        self.pickup_task = PickupTask.objects.create(
            provider=self.provider,
            driver=self.driver,
            helper=self.helper,
            status="assigned",
            waste_type="Tomato Waste",
            estimated_quantity=10.00
        )
        
        # Obtain tokens
        self.admin_token = self.get_token(self.admin)
        self.driver_token = self.get_token(self.driver)
        self.helper_token = self.get_token(self.helper)

    def get_token(self, user):
        response = self.client.post(self.login_url, {"email": user.email, "password": "password123"})
        return response.data['access']

    def test_worker_profile_availability_toggle(self):
        """Test worker can toggle their availability status via profile patch."""
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.driver_token}')
        profile_url = reverse('profile')
        
        # Check initial value is True (default)
        self.assertTrue(self.driver.is_available)
        
        # Set availability to False
        response = self.client.patch(profile_url, {"is_available": False}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(response.data['is_available'])
        
        # Verify database
        self.driver.refresh_from_db()
        self.assertFalse(self.driver.is_available)

    def test_worker_apply_for_leave(self):
        """Test worker can apply for leaves, view history, and admin can approve/reject leaves."""
        from accounts.models import Leave
        leaves_url = reverse('leave-list')
        
        # 1. Driver applies for leave
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.driver_token}')
        leave_data = {
            "start_date": "2026-07-01",
            "end_date": "2026-07-05",
            "reason": "Family vacation"
        }
        response = self.client.post(leaves_url, leave_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['status'], 'pending')
        self.assertEqual(response.data['worker_details']['email'], self.driver.email)
        
        leave_id = response.data['id']
        
        # 2. Driver views their leave history
        response = self.client.get(leaves_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]['id'], leave_id)
        
        # 3. Helper cannot view Driver's leave
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.helper_token}')
        response = self.client.get(leaves_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 0)  # Helper has no leaves applied yet
        
        # 4. Admin approves the leave request
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        leave_detail_url = reverse('leave-detail', kwargs={'pk': leave_id})
        response = self.client.patch(leave_detail_url, {"status": "approved"}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'approved')
        
        # 5. Worker cannot change status or modify approved leave
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.driver_token}')
        response = self.client.patch(leave_detail_url, {"reason": "Sick leave"}, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_helper_pickup_task_tracking_and_verification(self):
        """Test that helper can update pickup task status and verify waste quantities collected."""
        from accounts.models import PickupTask
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.helper_token}')
        task_detail_url = reverse('pickup-task-detail', kwargs={'pk': self.pickup_task.id})
        
        # Helper starts pickup task (in_progress)
        response = self.client.patch(task_detail_url, {"status": "in_progress"}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'in_progress')
        
        # Helper verifies waste quantity and completes task
        verify_data = {
            "status": "completed",
            "actual_quantity_collected": 11.50
        }
        response = self.client.patch(task_detail_url, verify_data, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'completed')
        self.assertEqual(float(response.data['actual_quantity_collected']), 11.50)
        
        # Verify in DB
        self.pickup_task.refresh_from_db()
        self.assertEqual(self.pickup_task.status, 'completed')
        self.assertEqual(float(self.pickup_task.actual_quantity_collected), 11.50)


class NewFeaturesTests(APITestCase):
    def setUp(self):
        # Create users
        self.admin = User.objects.create_superuser(
            email="admin_new@gmail.com",
            password="admin123",
            name="System Admin",
            role="admin"
        )
        self.provider1 = User.objects.create_user(
            email="prov1@gmail.com",
            password="password123",
            name="Provider 1",
            role="provider"
        )
        self.provider2 = User.objects.create_user(
            email="prov2@gmail.com",
            password="password123",
            name="Provider 2",
            role="provider"
        )
        self.buyer = User.objects.create_user(
            email="buyer_new@gmail.com",
            password="password123",
            name="Buyer New",
            role="buyer"
        )
        self.driver = User.objects.create_user(
            email="driver_new@gmail.com",
            password="password123",
            name="Driver New",
            role="worker",
            sub_role="driver",
            is_active=True
        )
        self.helper = User.objects.create_user(
            email="helper_new@gmail.com",
            password="password123",
            name="Helper New",
            role="worker",
            sub_role="helper",
            is_active=True
        )
        self.fm = User.objects.create_user(
            email="fm_new@gmail.com",
            password="password123",
            name="FM New",
            role="fertilizer_manager",
            is_active=True
        )

        # Tomato price for calculations
        VegetablePrice.objects.create(name="Tomato", price_per_kg=20.00)

        # Create fertilizer stock
        self.fertilizer = FertilizerStock.objects.create(
            name="Tomato Fertilizer",
            quantity_kg=100.00,
            price_per_kg=10.00
        )

        # Create pickup tasks and verifications
        self.task1 = PickupTask.objects.create(
            provider=self.provider1,
            driver=self.driver,
            helper=self.helper,
            status="completed",
            waste_type="Tomato Waste",
            estimated_quantity=10.00,
            actual_quantity_collected=10.00
        )
        from accounts.models import WasteVerification
        self.ver1 = WasteVerification.objects.create(
            pickup_task=self.task1,
            helper=self.helper,
            estimated_quantity=10.00,
            actual_quantity=10.00
        )

        self.task2 = PickupTask.objects.create(
            provider=self.provider2,
            driver=self.driver,
            helper=self.helper,
            status="completed",
            waste_type="Tomato Waste",
            estimated_quantity=20.00,
            actual_quantity_collected=20.00
        )
        self.ver2 = WasteVerification.objects.create(
            pickup_task=self.task2,
            helper=self.helper,
            estimated_quantity=20.00,
            actual_quantity=20.00
        )

        # Login and tokens
        self.admin_token = self.get_token(self.admin, "admin123")
        self.fm_token = self.get_token(self.fm, "password123")
        self.buyer_token = self.get_token(self.buyer, "password123")
        self.driver_token = self.get_token(self.driver, "password123")
        self.provider1_token = self.get_token(self.provider1, "password123")

    def get_token(self, user, password):
        login_url = reverse('login')
        response = self.client.post(login_url, {"email": user.email, "password": password})
        return response.data['access']

    def test_multi_pickup_batch_workflow(self):
        """Test creating a batch with multiple pickups and then completing it."""
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.fm_token}')
        
        # 1. Create batch in processing status
        url = reverse('fertilizer-batch-list')
        data = {
            "fertilizer_stock": self.fertilizer.id,
            "pickup_tasks": [self.task1.id, self.task2.id]
        }
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        batch_id = response.data['id']
        self.assertEqual(response.data['status'], 'processing')
        self.assertEqual(float(response.data['waste_processed_kg']), 30.00)
        
        # Verify tasks are marked as converted
        self.task1.refresh_from_db()
        self.task2.refresh_from_db()
        self.assertTrue(self.task1.is_converted)
        self.assertTrue(self.task2.is_converted)
        
        # Verify BatchContributions are created
        self.assertEqual(self.task1.batch_contribution.verified_quantity_kg, 10.00)
        self.assertEqual(self.task2.batch_contribution.verified_quantity_kg, 20.00)
        
        # 2. Try to double batch one of them should fail validation
        self.task3 = PickupTask.objects.create(
            provider=self.provider1,
            driver=self.driver,
            helper=self.helper,
            status="completed",
            waste_type="Tomato Waste",
            estimated_quantity=5.00,
            actual_quantity_collected=5.00
        )
        from accounts.models import WasteVerification
        WasteVerification.objects.create(
            pickup_task=self.task3,
            helper=self.helper,
            estimated_quantity=5.00,
            actual_quantity=5.00
        )
        data_bad = {
            "fertilizer_stock": self.fertilizer.id,
            "pickup_tasks": [self.task1.id, self.task3.id]
        }
        response = self.client.post(url, data_bad, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        
        # 3. Complete the batch
        complete_url = reverse('fertilizer-batch-detail', kwargs={'pk': batch_id}) + "complete/"
        response = self.client.post(complete_url, {"fertilizer_produced_kg": "15.00"}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'completed')
        self.assertEqual(float(response.data['fertilizer_produced_kg']), 15.00)
        
        # Verify stock was increased: 100 + 15 = 115
        self.fertilizer.refresh_from_db()
        self.assertEqual(float(self.fertilizer.quantity_kg), 115.00)
        
        # Verify notifications are sent
        prov1_notif = Notification.objects.filter(recipient=self.provider1, notification_type='waste_converted')
        self.assertTrue(prov1_notif.exists())

    def test_single_pickup_batch_workflow(self):
        """Test creating a batch with a single pickup (as the frontend dropdown does)."""
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.fm_token}')
        
        # 1. Create batch using pickup_task (singular)
        url = reverse('fertilizer-batch-list')
        data = {
            "fertilizer_stock": self.fertilizer.id,
            "pickup_task": self.task1.id
        }
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        batch_id = response.data['id']
        self.assertEqual(response.data['status'], 'processing')
        self.assertEqual(response.data['pickup_task'], self.task1.id)
        self.assertEqual(float(response.data['waste_processed_kg']), 10.00)
        
        # Verify task is marked as converted
        self.task1.refresh_from_db()
        self.assertTrue(self.task1.is_converted)
        
        # Verify BatchContribution is created
        self.assertEqual(self.task1.batch_contribution.verified_quantity_kg, 10.00)
        
        # 2. Complete the batch
        complete_url = reverse('fertilizer-batch-detail', kwargs={'pk': batch_id}) + "complete/"
        response = self.client.post(complete_url, {"fertilizer_produced_kg": "5.00"}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'completed')
        self.assertEqual(float(response.data['fertilizer_produced_kg']), 5.00)
        
        # Verify stock was increased: 100 + 5 = 105
        self.fertilizer.refresh_from_db()
        self.assertEqual(float(self.fertilizer.quantity_kg), 105.00)

    def test_order_delivery_and_cancellation_workflow(self):
        """Test Order driver assignment, delivery status, confirm delivery, and cancellation stock lock."""
        # 1. Buyer creates order
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer_token}')
        url = reverse('order-list')
        response = self.client.post(url, {
            "fertilizer": self.fertilizer.id,
            "quantity": 10.00,
            "delivery_address": "Test Road"
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        order_id = response.data['id']
        
        self.fertilizer.refresh_from_db()
        self.assertEqual(float(self.fertilizer.quantity_kg), 90.00)

        # 2. Admin assigns driver
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        assign_url = reverse('order-detail', kwargs={'pk': order_id}) + "assign-driver/"
        response = self.client.patch(assign_url, {"delivery_driver": self.driver.id}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['delivery_status'], 'assigned')
        
        # Check DeliveryStatusEvent
        events_url = reverse('order-detail', kwargs={'pk': order_id}) + "delivery-events/"
        response = self.client.get(events_url)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]['status'], 'assigned')

        # 3. Driver changes delivery status
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.driver_token}')
        status_url = reverse('order-detail', kwargs={'pk': order_id}) + "delivery-status/"
        response = self.client.patch(status_url, {"delivery_status": "out_for_delivery", "remarks": "On my way"}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['delivery_status'], 'out_for_delivery')

        response = self.client.patch(status_url, {"delivery_status": "delivered", "remarks": "At the door"}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['delivery_status'], 'delivered')
        self.assertIsNotNone(response.data['delivered_at'])

        # 4. Buyer confirms delivery
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer_token}')
        confirm_url = reverse('order-detail', kwargs={'pk': order_id}) + "confirm-delivery/"
        response = self.client.patch(confirm_url, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'completed')
        self.assertEqual(response.data['payment_status'], 'paid')

        # 5. Fails to cancel since it is completed
        cancel_url = reverse('order-detail', kwargs={'pk': order_id}) + "cancel/"
        response = self.client.patch(cancel_url, {"cancel_reason": "No longer needed"}, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_provider_wage_distribution(self):
        """Test wage distribution from order to contributors based on batch contributions percentage."""
        # Setup complete batch
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.fm_token}')
        batch_url = reverse('fertilizer-batch-list')
        response = self.client.post(batch_url, {
            "fertilizer_stock": self.fertilizer.id,
            "pickup_tasks": [self.task1.id, self.task2.id]
        }, format='json')
        batch_id = response.data['id']
        
        complete_url = reverse('fertilizer-batch-detail', kwargs={'pk': batch_id}) + "complete/"
        self.client.post(complete_url, {"fertilizer_produced_kg": "30.00"}, format='json')

        # Buyer creates and completes order
        self.fertilizer.price_per_kg = 200.00
        self.fertilizer.save()
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer_token}')
        order_url = reverse('order-list')
        order_resp = self.client.post(order_url, {
            "fertilizer": self.fertilizer.id,
            "quantity": 10.00,
            "delivery_address": "Test Road"
        })
        order_id = order_resp.data['id']

        # Admin assigns driver
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        assign_url = reverse('order-detail', kwargs={'pk': order_id}) + "assign-driver/"
        self.client.patch(assign_url, {"delivery_driver": self.driver.id}, format='json')

        # Driver updates status to delivered
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.driver_token}')
        status_url = reverse('order-detail', kwargs={'pk': order_id}) + "delivery-status/"
        self.client.patch(status_url, {"delivery_status": "out_for_delivery"}, format='json')
        self.client.patch(status_url, {"delivery_status": "delivered"}, format='json')

        # Buyer confirms delivery
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer_token}')
        confirm_url = reverse('order-detail', kwargs={'pk': order_id}) + "confirm-delivery/"
        self.client.patch(confirm_url, format='json')

        # Distribute wages
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        dist_url = reverse('order-detail', kwargs={'pk': order_id}) + "distribute-provider-wages/"
        response = self.client.post(dist_url, {"distributable_pool": "1500.00"}, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(len(response.data), 2)
        
        p1_pay = next(p for p in response.data if p['provider'] == self.provider1.id)
        p2_pay = next(p for p in response.data if p['provider'] == self.provider2.id)
        self.assertEqual(float(p1_pay['amount']), 500.00)
        self.assertEqual(float(p2_pay['amount']), 1000.00)
        self.assertEqual(p1_pay['status'], 'eligible')

        # Idempotency check
        response_again = self.client.post(dist_url, {"distributable_pool": "1500.00"}, format='json')
        self.assertEqual(response_again.status_code, status.HTTP_400_BAD_REQUEST)

        # Mark paid
        mark_paid_url = reverse('provider-payment-detail', kwargs={'pk': p1_pay['id']}) + "mark-paid/"
        response = self.client.patch(mark_paid_url, {"transaction_reference": "TX1234"}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'paid')
        self.assertEqual(response.data['transaction_reference'], 'TX1234')

    def test_leaves_and_assignment_validation(self):
        """Test worker leaves and that unavailable workers cannot be assigned to pickup tasks."""
        # 1. Driver applies for leave
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.driver_token}')
        leave_url = reverse('leave-list')
        from django.utils import timezone as tz
        today = tz.localdate()
        
        response = self.client.post(leave_url, {
            "start_date": str(today),
            "end_date": str(today),
            "reason": "Sick"
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        leave_id = response.data['id']

        # 2. Admin approves leave
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        approve_url = reverse('leave-detail', kwargs={'pk': leave_id}) + "approve/"
        response = self.client.patch(approve_url, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'approved')
        
        # Verify driver availability is set to False
        self.driver.refresh_from_db()
        self.assertFalse(self.driver.is_available)

        # 3. Admin attempts to assign driver to a new task (should fail validation)
        pickup_url = reverse('pickup-task-list')
        response = self.client.post(pickup_url, {
            "provider": self.provider1.id,
            "driver": self.driver.id,
            "helper": self.helper.id,
            "waste_type": "Tomato Waste",
            "estimated_quantity": 50.00
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("driver", response.data)

    def test_support_ticket_notifications(self):
        """Test support ticket notifications are triggered for creation and responses."""
        # Provider creates ticket
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.provider1_token}')
        url = reverse('support-ticket-list')
        response = self.client.post(url, {
            "subject": "App crash",
            "message": "The app crashed on my phone"
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        ticket_id = response.data['id']

        # Verify admin received notification
        admin_notifs = Notification.objects.filter(recipient=self.admin, notification_type='support_ticket_created')
        self.assertTrue(admin_notifs.exists())

        # Admin responds to ticket
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        detail_url = reverse('support-ticket-detail', kwargs={'pk': ticket_id})
        response = self.client.patch(detail_url, {
            "admin_response": "Please clear cache and try again.",
            "status": "resolved"
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        # Verify provider received notification
        prov_notifs = Notification.objects.filter(recipient=self.provider1, notification_type='support_ticket_responded')
        self.assertTrue(prov_notifs.exists())


class EndToEndRoleWorkflowTests(APITestCase):
    def setUp(self):
        # Create users for each of the six roles
        self.admin = User.objects.create_superuser(
            email="admin@test.com", password="admin123", name="Demo Admin", role="admin"
        )
        self.provider = User.objects.create_user(
            email="provider@test.com", password="password123", name="Demo Provider", role="provider"
        )
        self.driver = User.objects.create_user(
            email="driver@test.com", password="password123", name="Demo Driver", role="worker", sub_role="driver", is_active=True
        )
        self.helper = User.objects.create_user(
            email="helper@test.com", password="password123", name="Demo Helper", role="worker", sub_role="helper", is_active=True
        )
        self.manager = User.objects.create_user(
            email="manager@test.com", password="password123", name="Demo Manager", role="fertilizer_manager", is_active=True
        )
        self.buyer = User.objects.create_user(
            email="buyer@test.com", password="password123", name="Demo Buyer", role="buyer"
        )

        # Set up a vegetable price for conversion value calculations
        VegetablePrice.objects.create(name="Tomato", price_per_kg=20.00)

        # Setup initial fertilizer stock (must exist for orders/batches)
        self.fertilizer = FertilizerStock.objects.create(
            name="Tomato Fertilizer", quantity_kg=0.00, price_per_kg=10.00
        )

        # Tokens
        self.admin_token = self.get_token(self.admin, "admin123")
        self.provider_token = self.get_token(self.provider, "password123")
        self.driver_token = self.get_token(self.driver, "password123")
        self.helper_token = self.get_token(self.helper, "password123")
        self.manager_token = self.get_token(self.manager, "password123")
        self.buyer_token = self.get_token(self.buyer, "password123")

    def get_token(self, user, password):
        login_url = reverse('login')
        response = self.client.post(login_url, {"email": user.email, "password": password})
        return response.data['access']

    def test_complete_role_workflow_chain(self):
        """
        Executes and verifies the complete 15-step chain:
        Provider request -> Admin assignment -> Provider confirmation -> Driver collection ->
        Helper verification -> Provider dispute response -> Admin resolution -> Fertilizer conversion ->
        Batch completion -> Buyer order -> Admin driver assignment -> Driver delivery ->
        Buyer confirmation -> Admin wage distribution -> Provider payment
        """
        # 1. Provider request
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.provider_token}')
        pickup_url = reverse('pickup-task-list')
        response = self.client.post(pickup_url, {
            "waste_type": "Tomato Waste",
            "estimated_quantity": 50.00,
            "description": "Tomato waste for collection"
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        task_id = response.data['id']

        # Verify new_waste notifications
        fm_notif = Notification.objects.filter(recipient=self.manager, notification_type='new_waste')
        self.assertTrue(fm_notif.exists())

        # 2. Admin assignment
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        detail_url = reverse('pickup-task-detail', kwargs={'pk': task_id})
        response = self.client.patch(detail_url, {
            "driver": self.driver.id,
            "helper": self.helper.id
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'assigned')

        # Verify worker_assigned notification to provider
        prov_notif = Notification.objects.filter(recipient=self.provider, notification_type='worker_assigned')
        self.assertTrue(prov_notif.exists())

        # 3. Provider confirmation
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.provider_token}')
        confirm_url = detail_url + "confirm/"
        response = self.client.post(confirm_url, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['message'], f"Pickup #{task_id} confirmed. Status updated to in_progress.")

        # 4. Driver collection
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.driver_token}')
        response = self.client.patch(detail_url, {
            "status": "in_progress"
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        # 5. Helper verification (creates dispute since helper reports difference)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.helper_token}')
        verify_url = reverse('waste-verification-list')
        # Helper reports 45kg instead of 50kg, triggering dispute
        response = self.client.post(verify_url, {
            "pickup_task": task_id,
            "actual_quantity": 45.00,
            "difference_reason": "5kg of spoiled tomatoes discarded"
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        verification_id = response.data['id']

        # Verify that dispute was automatically created
        dispute = WasteDispute.objects.get(verification_id=verification_id)
        self.assertEqual(dispute.status, 'awaiting_provider')

        # 6. Provider dispute response (Provider disputes the verification)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.provider_token}')
        dispute_response_url = reverse('waste-dispute-detail', kwargs={'pk': dispute.id}) + "provider_response/"
        response = self.client.patch(dispute_response_url, {
            "decision": "dispute",
            "provider_reason": "I weighed it carefully and it was 50kg."
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'disputed')

        # 7. Admin resolution (Admin resolves the dispute)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        resolve_url = reverse('waste-dispute-detail', kwargs={'pk': dispute.id}) + "resolve/"
        response = self.client.patch(resolve_url, {
            "admin_resolution": "Splitting difference: resolved at 47.5kg."
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'resolved')

        # 8. Fertilizer conversion (FM converts waste)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.manager_token}')
        batch_url = reverse('fertilizer-batch-list')
        response = self.client.post(batch_url, {
            "fertilizer_stock": self.fertilizer.id,
            "pickup_task": task_id
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        batch_id = response.data['id']
        self.assertEqual(response.data['status'], 'processing')

        # 9. Batch completion (FM completes batch, adding stock)
        complete_url = reverse('fertilizer-batch-detail', kwargs={'pk': batch_id}) + "complete/"
        # Let's say we produce 25kg of fertilizer from it
        response = self.client.post(complete_url, {
            "fertilizer_produced_kg": 25.00
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'completed')

        # Verify stock was increased
        self.fertilizer.refresh_from_db()
        self.assertEqual(float(self.fertilizer.quantity_kg), 25.00)

        # 10. Buyer order (Buyer orders 10kg)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer_token}')
        order_url = reverse('order-list')
        response = self.client.post(order_url, {
            "fertilizer": self.fertilizer.id,
            "quantity": 10.00,
            "delivery_address": "789 Buyer Garden"
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        order_id = response.data['id']

        # Verify stock deducted: 25 - 10 = 15
        self.fertilizer.refresh_from_db()
        self.assertEqual(float(self.fertilizer.quantity_kg), 15.00)

        # 11. Admin driver assignment (Admin assigns driver to order)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        assign_driver_url = reverse('order-detail', kwargs={'pk': order_id}) + "assign-driver/"
        response = self.client.patch(assign_driver_url, {
            "delivery_driver": self.driver.id
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['delivery_status'], 'assigned')

        # 12. Driver delivery (out_for_delivery -> delivered)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.driver_token}')
        order_status_url = reverse('order-detail', kwargs={'pk': order_id}) + "delivery-status/"
        # Step A: out_for_delivery
        response = self.client.patch(order_status_url, {
            "delivery_status": "out_for_delivery",
            "remarks": "On route"
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['delivery_status'], 'out_for_delivery')

        # Step B: delivered
        response = self.client.patch(order_status_url, {
            "delivery_status": "delivered",
            "remarks": "Left at door"
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['delivery_status'], 'delivered')

        # 13. Buyer confirmation (Buyer confirms and pays)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer_token}')
        confirm_delivery_url = reverse('order-detail', kwargs={'pk': order_id}) + "confirm-delivery/"
        response = self.client.patch(confirm_delivery_url, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'completed')
        self.assertEqual(response.data['payment_status'], 'paid')

        # 14. Admin wage distribution
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        dist_wages_url = reverse('order-detail', kwargs={'pk': order_id}) + "distribute-provider-wages/"
        response = self.client.post(dist_wages_url, {
            "distributable_pool": 100.00
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(len(response.data), 1)
        payment_id = response.data[0]['id']
        self.assertEqual(float(response.data[0]['amount']), 100.00)
        self.assertEqual(response.data[0]['status'], 'eligible')

        # 15. Provider payment (Admin marks paid)
        mark_paid_url = reverse('provider-payment-detail', kwargs={'pk': payment_id}) + "mark-paid/"
        response = self.client.patch(mark_paid_url, {
            "transaction_reference": "TXN998877"
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'paid')
        self.assertEqual(response.data['transaction_reference'], 'TXN998877')


from decimal import Decimal
from django.test import RequestFactory
from django.contrib.admin.sites import AdminSite
from accounts.admin import ProviderPaymentForm, ProviderPaymentAdmin, PickupTaskAdmin
from accounts.models import PickupTaskItem

class ProviderPaymentAdminTests(APITestCase):
    def setUp(self):
        super().setUp()
        self.site = AdminSite()
        self.factory = RequestFactory()
        
        # Admin user
        self.admin_user = User.objects.create_superuser(
            email="admin_test@gmail.com",
            password="adminpassword",
            role="admin"
        )
        # Provider user
        self.provider_user = User.objects.create_user(
            email="provider_test@gmail.com",
            password="providerpassword",
            role="provider"
        )
        # Vegetable price
        self.veg_price = VegetablePrice.objects.create(
            name="Tomato",
            price_per_kg=Decimal('20.00')
        )
        
        # Completed pickup task
        self.completed_task = PickupTask.objects.create(
            provider=self.provider_user,
            status='completed',
            waste_type='Tomato',
            estimated_quantity=Decimal('10.00'),
            actual_quantity_collected=Decimal('8.00')
        )
        
        # Pending pickup task
        self.pending_task = PickupTask.objects.create(
            provider=self.provider_user,
            status='pending',
            waste_type='Tomato',
            estimated_quantity=Decimal('10.00')
        )

    def test_provider_payment_form_validation(self):
        # 1. No pickup task, no provider, no amount -> invalid
        form_data = {}
        form = ProviderPaymentForm(data=form_data)
        self.assertFalse(form.is_valid())
        self.assertIn('provider', form.errors)
        self.assertIn('amount', form.errors)

        # 2. Non-completed pickup task -> invalid
        form_data = {
            'pickup_task': self.pending_task.id,
            'status': 'pending'
        }
        form = ProviderPaymentForm(data=form_data)
        self.assertFalse(form.is_valid())
        self.assertIn('pickup_task', form.errors)

        # 3. Completed pickup task, provider and amount left blank -> valid
        form_data = {
            'pickup_task': self.completed_task.id,
            'status': 'pending'
        }
        form = ProviderPaymentForm(data=form_data)
        self.assertTrue(form.is_valid())

        # 4. No pickup task, but provider and amount present -> valid
        form_data = {
            'provider': self.provider_user.id,
            'amount': Decimal('50.00'),
            'status': 'pending'
        }
        form = ProviderPaymentForm(data=form_data)
        self.assertTrue(form.is_valid())

    def test_provider_payment_admin_save_model(self):
        # Admin creates a new payment for a completed task
        payment = ProviderPayment(
            pickup_task=self.completed_task,
        )
        
        admin_instance = ProviderPaymentAdmin(ProviderPayment, self.site)
        request = self.factory.get('/admin/')
        request.user = self.admin_user
        
        # Call save_model
        admin_instance.save_model(request, payment, form=None, change=False)
        payment.save()
        
        # Verify auto-populated values
        self.assertEqual(payment.provider, self.provider_user)
        # Tomato price is 20.00, waste price is 2.50. 8.00 kg collected * 2.50 = 20.00.
        self.assertEqual(payment.amount, Decimal('20.00'))
        self.assertIn("Salary/wage payment automatically populated", payment.notes)
        self.assertIn("Pickup #", payment.notes)

    def test_pickup_task_admin_bulk_action(self):
        # Run action on completed task and pending task
        queryset = PickupTask.objects.filter(id__in=[self.completed_task.id, self.pending_task.id])
        
        admin_instance = PickupTaskAdmin(PickupTask, self.site)
        request = self.factory.get('/admin/')
        request.user = self.admin_user
        
        # Mock message_user to verify feedback
        messages = []
        def mock_message_user(req, message, level=None):
            messages.append(message)
        admin_instance.message_user = mock_message_user
        
        # Trigger action
        admin_instance.generate_provider_payment(request, queryset)
        
        # Verify provider payment was created only for completed_task
        payments = ProviderPayment.objects.filter(pickup_task=self.completed_task)
        self.assertEqual(payments.count(), 1)
        payment = payments.first()
        self.assertEqual(payment.provider, self.provider_user)
        self.assertEqual(payment.amount, Decimal('20.00'))
        
        # Pending task should not have any payment
        self.assertFalse(ProviderPayment.objects.filter(pickup_task=self.pending_task).exists())
        
        # Verify action message output
        self.assertEqual(len(messages), 1)
        self.assertIn("Successfully generated 1 provider payment(s)", messages[0])


class RecommendationEngineTests(APITestCase):
    def setUp(self):
        super().setUp()
        self.buyer = User.objects.create_user(
            email="buyer_rec@gmail.com",
            password="buyerpassword",
            role="buyer"
        )
        login_url = reverse('login')
        response = self.client.post(login_url, {"email": self.buyer.email, "password": "buyerpassword"})
        self.buyer_token = response.data['access']
        
        # Create active fertilizer stocks for mapping
        self.organic_stock = FertilizerStock.objects.create(
            name="EcoGro Compost",
            quantity_kg=Decimal("100.00"),
            price_per_kg=Decimal("12.00"),
            category="Organic",
            is_available=True,
            slug="ecogro-compost"
        )
        self.npk_stock = FertilizerStock.objects.create(
            name="NPK Fertilizer",
            quantity_kg=Decimal("100.00"),
            price_per_kg=Decimal("15.00"),
            category="NPK",
            is_available=True,
            slug="npk-fertilizer"
        )
        self.pk_stock = FertilizerStock.objects.create(
            name="PK Fertilizer",
            quantity_kg=Decimal("100.00"),
            price_per_kg=Decimal("14.00"),
            category="PK",
            is_available=True,
            slug="pk-fertilizer"
        )
        self.urea_stock = FertilizerStock.objects.create(
            name="Urea Fertilizer",
            quantity_kg=Decimal("100.00"),
            price_per_kg=Decimal("10.00"),
            category="Urea",
            is_available=True,
            slug="urea-fertilizer"
        )

    def test_exact_match_recommendation(self):
        # Tomato, Loamy, 1.0 -> row 5: Tomato, Loamy, 1.0, Organic
        url = reverse('recommendation-list')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer_token}')
        response = self.client.post(url, {
            "preferred_crop": "Tomato",
            "soil_type": "Loamy",
            "area_acres": 1.0
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['recommended_fertilizer'], self.organic_stock.id)
        self.assertIn("Recommended Organic based on crop-soil-area dataset", response.data['reason'])
        self.assertIn("Exact match found in dataset", response.data['reason'])
        # Organic quantity per acre is 25 kg -> 1.0 * 25 = 25.0
        self.assertEqual(float(response.data['recommended_quantity_kg']), 25.0)

    def test_closest_area_match_recommendation(self):
        # Tomato, Loamy, 10.0 -> closest is Tomato, Loamy, 1.5, PK (Row 65)
        url = reverse('recommendation-list')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer_token}')
        response = self.client.post(url, {
            "preferred_crop": "Tomato",
            "soil_type": "Loamy",
            "area_acres": 10.0
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['recommended_fertilizer'], self.pk_stock.id)
        self.assertIn("Recommended PK based on crop-soil-area dataset", response.data['reason'])
        self.assertIn("Matched crop 'tomato' and soil 'loamy' with closest area 1.5 acres", response.data['reason'])
        # PK quantity per acre is default 20 kg -> 10.0 * 20 = 200.0
        self.assertEqual(float(response.data['recommended_quantity_kg']), 200.0)

    def test_crop_only_closest_area_recommendation(self):
        # Turmeric, Loamy, 2.0 -> matches Turmeric (soil Clay Loam, area 2.5, NPK)
        url = reverse('recommendation-list')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer_token}')
        response = self.client.post(url, {
            "preferred_crop": "Turmeric",
            "soil_type": "Loamy",
            "area_acres": 2.0
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['recommended_fertilizer'], self.npk_stock.id)
        self.assertIn("Recommended NPK based on crop-soil-area dataset", response.data['reason'])
        self.assertIn("Matched crop 'turmeric' (soil 'clay loam') with closest area 2.5 acres", response.data['reason'])
        # NPK quantity per acre is default 20 kg -> 2.0 * 20 = 40.0
        self.assertEqual(float(response.data['recommended_quantity_kg']), 40.0)

    def test_unsupported_crop_recommendation(self):
        # Super Crop, Loamy, 1.0 -> no match in dataset. Since no suitability stock exists, it should not recommend a stock but return reason.
        url = reverse('recommendation-list')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer_token}')
        response = self.client.post(url, {
            "preferred_crop": "Super Crop",
            "soil_type": "Loamy",
            "area_acres": 1.0
        })
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIsNone(response.data['recommended_fertilizer'])
        self.assertIn("No matching crop 'super crop' found in dataset", response.data['reason'])


class ProviderWagesAdditionalTests(APITestCase):
    def setUp(self):
        # Create users
        self.admin = User.objects.create_superuser(
            email="admin_extra@gmail.com",
            password="admin123",
            name="System Admin Extra",
            role="admin"
        )
        self.provider = User.objects.create_user(
            email="provider_extra@gmail.com",
            password="password123",
            name="Provider Extra",
            role="provider"
        )
        self.buyer = User.objects.create_user(
            email="buyer_extra@gmail.com",
            password="password123",
            name="Buyer Extra",
            role="buyer"
        )
        self.driver = User.objects.create_user(
            email="driver_extra@gmail.com",
            password="password123",
            name="Driver Extra",
            role="worker",
            sub_role="driver",
            is_active=True
        )
        self.helper = User.objects.create_user(
            email="helper_extra@gmail.com",
            password="password123",
            name="Helper Extra",
            role="worker",
            sub_role="helper",
            is_active=True
        )
        self.fm = User.objects.create_user(
            email="fm_extra@gmail.com",
            password="password123",
            name="FM Extra",
            role="fertilizer_manager",
            is_active=True
        )

        # Tomato price
        VegetablePrice.objects.create(name="Tomato", price_per_kg=20.00)

        # Fertilizer stock
        self.fertilizer = FertilizerStock.objects.create(
            name="Tomato Fertilizer",
            quantity_kg=100.00,
            price_per_kg=10.00
        )

        # Pickup task
        self.pickup_task = PickupTask.objects.create(
            provider=self.provider,
            driver=self.driver,
            helper=self.helper,
            status="completed",
            waste_type="Tomato Waste",
            estimated_quantity=10.00,
            actual_quantity_collected=10.00
        )

        # Verification
        self.verification = WasteVerification.objects.create(
            pickup_task=self.pickup_task,
            helper=self.helper,
            estimated_quantity=10.00,
            actual_quantity=10.00
        )

        # Tokens
        self.admin_token = self.get_token(self.admin, "admin123")
        self.fm_token = self.get_token(self.fm, "password123")
        self.buyer_token = self.get_token(self.buyer, "password123")
        self.driver_token = self.get_token(self.driver, "password123")

    def get_token(self, user, password):
        login_url = reverse('login')
        response = self.client.post(login_url, {"email": user.email, "password": password})
        return response.data['access']

    def test_convert_fails_with_unresolved_dispute(self):
        # Create a dispute with status awaiting_provider
        from accounts.models import WasteDispute
        dispute = WasteDispute.objects.create(
            verification=self.verification,
            provider=self.provider,
            status='awaiting_provider'
        )
        
        # Try to convert
        url = reverse('pickup-task-detail', kwargs={'pk': self.pickup_task.id}) + "convert/"
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.fm_token}')
        response = self.client.post(url)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("unresolved disputes", response.data['error'])
        
        # Change status to accepted
        dispute.status = 'accepted'
        dispute.save()
        
        # Convert should now succeed
        response2 = self.client.post(url)
        self.assertEqual(response2.status_code, status.HTTP_200_OK)

    def test_convert_atomic_rollback(self):
        from unittest.mock import patch
        
        initial_stock = self.fertilizer.quantity_kg
        
        url = reverse('pickup-task-detail', kwargs={'pk': self.pickup_task.id}) + "convert/"
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.fm_token}')
        
        with patch('accounts.models.BatchContribution.objects.get_or_create', side_effect=Exception("Simulated contribution failure")):
            try:
                response = self.client.post(url)
            except Exception:
                pass
            
        # Verify that stock quantity was rolled back and is unchanged
        self.fertilizer.refresh_from_db()
        self.assertEqual(self.fertilizer.quantity_kg, initial_stock)
        
        # Verify pickup task status is not converted
        self.pickup_task.refresh_from_db()
        self.assertFalse(self.pickup_task.is_converted)

    def test_distribute_wages_exceeds_total_price(self):
        # Set up a completed batch and order
        url = reverse('pickup-task-detail', kwargs={'pk': self.pickup_task.id}) + "convert/"
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.fm_token}')
        self.client.post(url)
        
        # Create buyer order
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer_token}')
        order_url = reverse('order-list')
        order_resp = self.client.post(order_url, {
            "fertilizer": self.fertilizer.id,
            "quantity": 5.00,
            "delivery_address": "Test Road"
        })
        order_id = order_resp.data['id']
        
        # Admin assigns driver
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        assign_url = reverse('order-detail', kwargs={'pk': order_id}) + "assign-driver/"
        self.client.patch(assign_url, {"delivery_driver": self.driver.id}, format='json')
        
        # Driver delivers
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.driver_token}')
        status_url = reverse('order-detail', kwargs={'pk': order_id}) + "delivery-status/"
        self.client.patch(status_url, {"delivery_status": "out_for_delivery"}, format='json')
        self.client.patch(status_url, {"delivery_status": "delivered"}, format='json')
        
        # Buyer confirms delivery
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer_token}')
        confirm_url = reverse('order-detail', kwargs={'pk': order_id}) + "confirm-delivery/"
        self.client.patch(confirm_url, format='json')
        
        # Try to distribute pool > order_total (e.g. pool = 100, order_total = 50)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        dist_url = reverse('order-detail', kwargs={'pk': order_id}) + "distribute-provider-wages/"
        response = self.client.post(dist_url, {"distributable_pool": "100.00"}, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("cannot exceed", response.data['error'])

    def test_distribute_wages_missing_contributions_response(self):
        from accounts.models import WasteToFertilizerBatch
        batch = WasteToFertilizerBatch.objects.create(
            pickup_task=self.pickup_task,
            fertilizer_stock=self.fertilizer,
            waste_processed_kg=10.00,
            fertilizer_produced_kg=5.00,
            status='completed'
        )
        
        # Create buyer order
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer_token}')
        order_url = reverse('order-list')
        order_resp = self.client.post(order_url, {
            "fertilizer": self.fertilizer.id,
            "quantity": 2.00,
            "delivery_address": "Test Road"
        })
        order_id = order_resp.data['id']
        
        # Admin assigns driver
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        assign_url = reverse('order-detail', kwargs={'pk': order_id}) + "assign-driver/"
        self.client.patch(assign_url, {"delivery_driver": self.driver.id}, format='json')
        
        # Driver delivers
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.driver_token}')
        status_url = reverse('order-detail', kwargs={'pk': order_id}) + "delivery-status/"
        self.client.patch(status_url, {"delivery_status": "out_for_delivery"}, format='json')
        self.client.patch(status_url, {"delivery_status": "delivered"}, format='json')
        
        # Buyer confirms delivery
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer_token}')
        confirm_url = reverse('order-detail', kwargs={'pk': order_id}) + "confirm-delivery/"
        self.client.patch(confirm_url, format='json')
        
        # Distribute wages
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        dist_url = reverse('order-detail', kwargs={'pk': order_id}) + "distribute-provider-wages/"
        response = self.client.post(dist_url, {"distributable_pool": "10.00"}, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data['detail'], "No provider contributions found for this fertilizer.")
        self.assertEqual(response.data['fertilizer_id'], self.fertilizer.id)
        self.assertEqual(response.data['missing_batch_ids'], [batch.id])

    def test_provider_payment_unique_constraint(self):
        from django.db import IntegrityError
        from accounts.models import ProviderPayment, Order
        
        order = Order.objects.create(
            buyer=self.buyer,
            fertilizer=self.fertilizer,
            quantity=10.00,
            total_price=100.00
        )
        
        p1 = ProviderPayment.objects.create(
            provider=self.provider,
            amount=50.00,
            order=order,
            status='eligible'
        )
        
        from django.db import transaction
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                ProviderPayment.objects.create(
                    provider=self.provider,
                    amount=50.00,
                    order=order,
                    status='eligible'
                )
            
        p_none1 = ProviderPayment.objects.create(
            provider=self.provider,
            amount=30.00,
            order=None,
            status='eligible'
        )
        p_none2 = ProviderPayment.objects.create(
            provider=self.provider,
            amount=40.00,
            order=None,
            status='eligible'
        )
        self.assertIsNotNone(p_none1.id)
        self.assertIsNotNone(p_none2.id)

    def test_worker_assignment_notifications(self):
        from accounts.models import Notification
        
        Notification.objects.all().delete()
        
        url = reverse('pickup-task-detail', kwargs={'pk': self.pickup_task.id})
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        
        self.pickup_task.driver = None
        self.pickup_task.helper = None
        self.pickup_task.status = 'pending'
        self.pickup_task.save()
        
        response = self.client.patch(url, {
            "driver": self.driver.id,
            "helper": self.helper.id,
            "status": "assigned"
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        provider_notifs = Notification.objects.filter(recipient=self.provider, notification_type='worker_assigned')
        driver_notifs = Notification.objects.filter(recipient=self.driver, notification_type='worker_assigned')
        helper_notifs = Notification.objects.filter(recipient=self.helper, notification_type='worker_assigned')
        
        self.assertTrue(provider_notifs.exists())
        self.assertTrue(driver_notifs.exists())
        self.assertTrue(helper_notifs.exists())

    def test_provider_payment_notifications(self):
        url = reverse('pickup-task-detail', kwargs={'pk': self.pickup_task.id}) + "convert/"
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.fm_token}')
        self.client.post(url)
        
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer_token}')
        order_url = reverse('order-list')
        order_resp = self.client.post(order_url, {
            "fertilizer": self.fertilizer.id,
            "quantity": 5.00,
            "delivery_address": "Test Road"
        })
        order_id = order_resp.data['id']
        
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        assign_url = reverse('order-detail', kwargs={'pk': order_id}) + "assign-driver/"
        self.client.patch(assign_url, {"delivery_driver": self.driver.id}, format='json')
        
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.driver_token}')
        status_url = reverse('order-detail', kwargs={'pk': order_id}) + "delivery-status/"
        self.client.patch(status_url, {"delivery_status": "out_for_delivery"}, format='json')
        self.client.patch(status_url, {"delivery_status": "delivered"}, format='json')
        
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer_token}')
        confirm_url = reverse('order-detail', kwargs={'pk': order_id}) + "confirm-delivery/"
        self.client.patch(confirm_url, format='json')
        
        from accounts.models import Notification
        Notification.objects.all().delete()
        
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.admin_token}')
        dist_url = reverse('order-detail', kwargs={'pk': order_id}) + "distribute-provider-wages/"
        dist_resp = self.client.post(dist_url, {"distributable_pool": "30.00"}, format='json')
        self.assertEqual(dist_resp.status_code, status.HTTP_201_CREATED)
        
        provider_created_notifs = Notification.objects.filter(
            recipient=self.provider,
            notification_type='provider_payment_created'
        )
        self.assertTrue(provider_created_notifs.exists())
        
        admin_created_notifs = Notification.objects.filter(
            recipient=self.admin,
            notification_type='provider_payment_created'
        )
        self.assertTrue(admin_created_notifs.exists())
        
        payment_id = dist_resp.data[0]['id']
        mark_paid_url = reverse('provider-payment-detail', kwargs={'pk': payment_id}) + "mark-paid/"
        self.client.patch(mark_paid_url, {"transaction_reference": "TX_TEST"}, format='json')
        
        provider_paid_notifs = Notification.objects.filter(
            recipient=self.provider,
            notification_type='provider_payment_paid'
        )
        self.assertTrue(provider_paid_notifs.exists())


class FertilizerStockRequestTests(APITestCase):
    def setUp(self):
        from decimal import Decimal
        super().setUp()
        self.buyer1 = User.objects.create_user(
            email="buyer1@test.com", password="password123", name="Buyer One", role="buyer"
        )
        self.buyer2 = User.objects.create_user(
            email="buyer2@test.com", password="password123", name="Buyer Two", role="buyer"
        )
        self.manager_active1 = User.objects.create_user(
            email="mgr1@test.com", password="password123", name="Mgr One", role="fertilizer_manager", is_active=True
        )
        self.manager_active2 = User.objects.create_user(
            email="mgr2@test.com", password="password123", name="Mgr Two", role="fertilizer_manager", is_active=True
        )
        self.manager_inactive = User.objects.create_user(
            email="mgr_in@test.com", password="password123", name="Mgr Inactive", role="fertilizer_manager", is_active=False
        )
        self.worker_active = User.objects.create_user(
            email="worker@test.com", password="password123", name="Worker", role="worker", is_active=True
        )
        
        self.buyer1_token = self.get_token(self.buyer1, "password123")
        self.buyer2_token = self.get_token(self.buyer2, "password123")
        self.manager_token = self.get_token(self.manager_active1, "password123")
        
        self.available_stock = FertilizerStock.objects.create(
            name="Available Fertilizer", quantity_kg=Decimal("100.00"), price_per_kg=Decimal("10.00"), is_available=True, slug="available-fertilizer"
        )
        self.unavailable_stock = FertilizerStock.objects.create(
            name="Unavailable Fertilizer", quantity_kg=Decimal("0.00"), price_per_kg=Decimal("10.00"), is_available=False, slug="unavailable-fertilizer"
        )
        
        self.rec_unavailable = Recommendation.objects.create(
            buyer=self.buyer1,
            preferred_crop="Rice",
            soil_type="Clay",
            area_acres=Decimal("2.00"),
            recommended_fertilizer=None,
            suggested_fertilizer_name="Urea",
            recommended_quantity_kg=Decimal("50.00"),
            reason="Unavailable recommendation reason"
        )
        self.rec_available = Recommendation.objects.create(
            buyer=self.buyer1,
            preferred_crop="Wheat",
            soil_type="Loamy",
            area_acres=Decimal("3.00"),
            recommended_fertilizer=self.available_stock,
            suggested_fertilizer_name="Available Fertilizer",
            recommended_quantity_kg=Decimal("60.00"),
            reason="Available recommendation reason"
        )
        self.rec_missing_name = Recommendation.objects.create(
            buyer=self.buyer1,
            preferred_crop="Wheat",
            soil_type="Loamy",
            area_acres=Decimal("3.00"),
            recommended_fertilizer=None,
            suggested_fertilizer_name=None,
            recommended_quantity_kg=Decimal("60.00"),
            reason="Missing name reason"
        )

    def get_token(self, user, password):
        login_url = reverse('login')
        response = self.client.post(login_url, {"email": user.email, "password": password})
        return response.data['access']

    def test_buyer_can_request_unavailable_fertilizer(self):
        url = reverse('recommendation-detail', kwargs={'pk': self.rec_unavailable.id}) + "request-stock/"
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer1_token}')
        response = self.client.post(url, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['fertilizer_name'], "Urea")
        self.assertEqual(float(response.data['requested_quantity_kg']), 50.00)
        self.assertEqual(response.data['status'], "requested")

    def test_available_fertilizer_cannot_be_requested(self):
        url = reverse('recommendation-detail', kwargs={'pk': self.rec_available.id}) + "request-stock/"
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer1_token}')
        response = self.client.post(url, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_another_buyer_cannot_request_someone_elses_recommendation(self):
        url = reverse('recommendation-detail', kwargs={'pk': self.rec_unavailable.id}) + "request-stock/"
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer2_token}')
        response = self.client.post(url, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_duplicate_clicks_create_only_one_request(self):
        url = reverse('recommendation-detail', kwargs={'pk': self.rec_unavailable.id}) + "request-stock/"
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer1_token}')
        
        response1 = self.client.post(url, format='json')
        self.assertEqual(response1.status_code, status.HTTP_201_CREATED)
        req_id = response1.data['id']
        
        response2 = self.client.post(url, format='json')
        self.assertEqual(response2.status_code, status.HTTP_200_OK)
        self.assertEqual(response2.data['id'], req_id)
        
        self.assertEqual(FertilizerStockRequest.objects.filter(recommendation=self.rec_unavailable).count(), 1)

    def test_every_active_fertilizer_manager_receives_one_notification(self):
        url = reverse('recommendation-detail', kwargs={'pk': self.rec_unavailable.id}) + "request-stock/"
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer1_token}')
        response = self.client.post(url, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        
        notifs_mgr1 = Notification.objects.filter(recipient=self.manager_active1, notification_type="fertilizer_stock_requested")
        notifs_mgr2 = Notification.objects.filter(recipient=self.manager_active2, notification_type="fertilizer_stock_requested")
        self.assertEqual(notifs_mgr1.count(), 1)
        self.assertEqual(notifs_mgr2.count(), 1)
        
        self.assertIn("Buyer One requested 50.00 kg of Urea for Rice.", notifs_mgr1.first().message)

    def test_inactive_or_non_manager_users_do_not_receive_manager_notification(self):
        url = reverse('recommendation-detail', kwargs={'pk': self.rec_unavailable.id}) + "request-stock/"
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.buyer1_token}')
        response = self.client.post(url, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        
        notifs_inactive = Notification.objects.filter(recipient=self.manager_inactive, notification_type="fertilizer_stock_requested")
        self.assertEqual(notifs_inactive.count(), 0)
        
        notifs_worker = Notification.objects.filter(recipient=self.worker_active, notification_type="fertilizer_stock_requested")
        self.assertEqual(notifs_worker.count(), 0)

    def test_updating_request_status_notifies_buyer(self):
        stock_request = FertilizerStockRequest.objects.create(
            buyer=self.buyer1,
            recommendation=self.rec_unavailable,
            fertilizer_name="Urea",
            preferred_crop="Rice",
            soil_type="Clay",
            area_acres=Decimal("2.00"),
            requested_quantity_kg=Decimal("50.00"),
            status="requested"
        )
        
        detail_url = reverse('fertilizer-stock-request-detail', kwargs={'pk': stock_request.id})
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.manager_token}')
        
        Notification.objects.all().delete()
        response = self.client.patch(detail_url, {"status": "reviewing"}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        buyer_notifs = Notification.objects.filter(recipient=self.buyer1, notification_type="fertilizer_stock_request_updated")
        self.assertEqual(buyer_notifs.count(), 1)
        self.assertIn("reviewing", buyer_notifs.first().message)









