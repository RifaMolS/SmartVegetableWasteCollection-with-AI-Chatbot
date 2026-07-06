from django.urls import path, include
from rest_framework_simplejwt.views import TokenRefreshView
from rest_framework.routers import DefaultRouter
from .views import (
    RegisterView, CustomTokenObtainPairView, UserProfileView,
    VegetablePriceViewSet, PickupTaskViewSet, OrderViewSet, AdminReportView,
    ProviderPaymentViewSet, UserViewSet, FertilizerStockViewSet, FertilizerManagerCreateView,
    WasteToFertilizerBatchViewSet, SupportTicketViewSet, LeaveViewSet, ChatbotView,
    NotificationViewSet,
    WasteVerificationViewSet, WasteDisputeViewSet,
    FertilizerReviewViewSet, BatchContributionViewSet,
    RecommendationViewSet, FacilitySettingsView, ProfileAvailabilityView,
    FertilizerStockRequestViewSet,
)

router = DefaultRouter()
router.register('vegetables', VegetablePriceViewSet, basename='vegetable')
router.register('pickup-tasks', PickupTaskViewSet, basename='pickup-task')
router.register('orders', OrderViewSet, basename='order')
router.register('provider-payments', ProviderPaymentViewSet, basename='provider-payment')
router.register('users', UserViewSet, basename='user')
router.register('fertilizer-stock', FertilizerStockViewSet, basename='fertilizer-stock')
router.register('fertilizer-batches', WasteToFertilizerBatchViewSet, basename='fertilizer-batch')
router.register('support-tickets', SupportTicketViewSet, basename='support-ticket')
router.register('leaves', LeaveViewSet, basename='leave')
router.register('notifications', NotificationViewSet, basename='notification')
router.register('waste-verifications', WasteVerificationViewSet, basename='waste-verification')
router.register('waste-disputes', WasteDisputeViewSet, basename='waste-dispute')
router.register('recommendations', RecommendationViewSet, basename='recommendation')
router.register('fertilizer-stock-requests', FertilizerStockRequestViewSet, basename='fertilizer-stock-request')

# Nested: /fertilizer-stock/{fertilizer_pk}/reviews/
fertilizer_router = DefaultRouter()
fertilizer_router.register('fertilizer-stock', FertilizerStockViewSet, basename='fert')
fertilizer_reviews_urlpatterns = [
    path(
        'fertilizer-stock/<int:fertilizer_pk>/reviews/',
        FertilizerReviewViewSet.as_view({'get': 'list', 'post': 'create'}),
        name='fertilizer-reviews'
    ),
    path(
        'fertilizer-stock/<int:fertilizer_pk>/reviews/<int:pk>/',
        FertilizerReviewViewSet.as_view({'get': 'retrieve'}),
        name='fertilizer-review-detail'
    ),
]

# Nested: /fertilizer-batches/{batch_pk}/contributions/
batch_contributions_urlpatterns = [
    path(
        'fertilizer-batches/<int:batch_pk>/contributions/',
        BatchContributionViewSet.as_view({'get': 'list'}),
        name='batch-contributions'
    ),
]

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('login/', CustomTokenObtainPairView.as_view(), name='login'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('profile/', UserProfileView.as_view(), name='profile'),
    path('profile/availability/', ProfileAvailabilityView.as_view(), name='profile-availability'),
    path('admin/reports/', AdminReportView.as_view(), name='admin_reports'),
    path('fertilizer-managers/', FertilizerManagerCreateView.as_view(), name='fertilizer-manager-create'),
    path('facility-settings/', FacilitySettingsView.as_view(), name='facility-settings'),
    path('chatbot/', ChatbotView.as_view(), name='chatbot'),
    path('', include(router.urls)),
    *fertilizer_reviews_urlpatterns,
    *batch_contributions_urlpatterns,
]
