# accounts/urls.py
from django.urls import path
from .views import (
    RegisterView, LoginView, FinanceView,
    WalletCreateView, TransactionView, TransactionDetailView,
    LogoutView, GoogleLoginView, user_profile,
    BudgetCreateView, DebtCreateView, WalletDetailView, BudgetDetailView,
    CategoryCreateView, CategoryDetailView
)
from rest_framework_simplejwt.views import TokenRefreshView

urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),
    path('login/', LoginView.as_view(), name='login'),
    path('finance/', FinanceView.as_view(), name='finance'),
    path('wallet/', WalletCreateView.as_view(), name='wallet_create'),
    path('wallet/<int:pk>/', WalletDetailView.as_view(), name='wallet_detail'),
    path('transaction/', TransactionView.as_view(), name='transaction'),
    path('transaction/<int:pk>/', TransactionDetailView.as_view(), name='transaction_detail'),
    path('budget/', BudgetCreateView.as_view(), name='budget_create'),
    path('budget/<int:pk>/', BudgetDetailView.as_view(), name='budget_detail'),
    path('category/', CategoryCreateView.as_view(), name='category_create'),
    path('category/<int:pk>/', CategoryDetailView.as_view(), name='category_detail'),
    path('debt/', DebtCreateView.as_view(), name='debt_create'),
    path('logout/', LogoutView.as_view(), name='logout'),
    path('google-login/', GoogleLoginView.as_view(), name='google_login'),
    path('user/', user_profile),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
]