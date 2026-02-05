# accounts/views.py
from datetime import date
from django.contrib.auth import authenticate
from django.db.models import Sum, Q, F
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from .models import User, Wallet, Transaction, Budget, Debt, Category
from .serializers import (
    UserSerializer,
    WalletSerializer,
    TransactionSerializer,
    BudgetSerializer,
    DebtSerializer,
    CategorySerializer,
)
from allauth.socialaccount.providers.google.views import GoogleOAuth2Adapter
from allauth.socialaccount.providers.oauth2.client import OAuth2Client
from dj_rest_auth.registration.views import SocialLoginView
from django.conf import settings

class HomeView(APIView):
    def get(self, request):
        return Response({"message": "Welcome to your dashboard!"})

# =========================
# Google Login
# =========================
class GoogleLoginView(SocialLoginView):
    adapter_class = GoogleOAuth2Adapter
    callback_url = settings.GOOGLE_OAUTH_CALLBACK_URL  # From settings or .env
    client_class = OAuth2Client

# =========================
# Register
# =========================
class RegisterView(APIView):
    def post(self, request):
        serializer = UserSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            Wallet.objects.create(user=user, name="Cash", balance=0)
            Wallet.objects.create(user=user, name="Card", balance=0)
            refresh = RefreshToken.for_user(user)
            return Response({
                "access": str(refresh.access_token),
                "refresh": str(refresh),
            }, status=201)
        return Response(serializer.errors, status=400)

# =========================
# Login
# =========================
class LoginView(APIView):
    def post(self, request):
        user = authenticate(
            email=request.data.get("email"),
            password=request.data.get("password")
        )
        if not user:
            return Response({"detail": "Invalid credentials"}, status=401)
        refresh = RefreshToken.for_user(user)
        return Response({
            "access": str(refresh.access_token),
            "refresh": str(refresh),
        })

# =========================
# Finance Dashboard
# =========================
class FinanceView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        today = date.today()

        transactions = Transaction.objects.filter(
            user=user,
            date__year=today.year,
            date__month=today.month
        )

        # ---------------- INCOME ----------------
        income = (
            transactions.filter(type="income")
            .aggregate(total=Sum("amount"))["total"]
            or 0
        )

        # ---------------- EXPENSES ----------------
        expenses = (
            transactions.filter(type="expense")
            .aggregate(total=Sum("amount"))["total"]
            or 0
        )

        # ---------------- EXPENSES BY CATEGORY ----------------
        category_qs = (
            transactions.filter(type="expense", category__isnull=False)
            .values("category__id", "category__name")
            .annotate(amount=Sum("amount"))
        )

        categories = [
            {
                "id": c["category__id"],
                "name": c["category__name"],
                "amount": c["amount"] or 0
            }
            for c in category_qs
        ]

        # ---------------- WALLETS ----------------
        wallets = WalletSerializer(
            Wallet.objects.filter(user=user),
            many=True
        ).data

        # ---------------- BUDGETS ----------------
        budgets_qs = Budget.objects.filter(user=user)
        budgets = BudgetSerializer(
            budgets_qs,
            many=True,
            context={"request": request}
        ).data

        total_limit = (
            budgets_qs.aggregate(total=Sum("limit"))["total"]
            or 0
        )

        # ---------------- DEBTS ----------------
        debts = DebtSerializer(
            Debt.objects.filter(user=user),
            many=True
        ).data

        return Response({
            "income": income,
            "expenses": expenses,
            "wallets": wallets,
            "categories": categories,
            "budgets": budgets,
            "total_limit": total_limit,
            "total_spent": expenses,
            "debts": debts
        })


# =========================
# Wallet CRUD
# =========================
class WalletCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = WalletSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(user=request.user)
            return Response(serializer.data, status=201)
        return Response(serializer.errors, status=400)

class WalletDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get_object(self, pk):
        return Wallet.objects.filter(pk=pk, user=self.request.user).first()

    def get(self, request, pk):
        wallet = self.get_object(pk)
        if not wallet:
            return Response({"detail": "Not found"}, status=404)
        return Response(WalletSerializer(wallet).data)

    def patch(self, request, pk):
        wallet = self.get_object(pk)
        if not wallet:
            return Response({"detail": "Not found"}, status=404)
        serializer = WalletSerializer(wallet, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=400)

    def delete(self, request, pk):
        wallet = self.get_object(pk)
        if not wallet:
            return Response({"detail": "Not found"}, status=404)
        wallet.delete()
        return Response(status=204)

# =========================
# Transaction CRUD
# =========================
class TransactionView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = Transaction.objects.filter(user=request.user)
        # Optional filtering by wallet and category for detail screens
        wallet_id = request.query_params.get("wallet")
        if wallet_id:
            qs = qs.filter(wallet_id=wallet_id)
        category_id = request.query_params.get("category")
        if category_id:
            qs = qs.filter(category_id=category_id)
        qs = qs.order_by("-date", "-time")
        return Response(TransactionSerializer(qs, many=True).data)

    def post(self, request):
        serializer = TransactionSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            transaction = serializer.save()
            wallet = transaction.wallet
            if transaction.type == "income":
                wallet.balance += transaction.amount
            else:
                wallet.balance -= transaction.amount
            wallet.save()
            return Response(serializer.data, status=201)
        return Response(serializer.errors, status=400)

class TransactionDetailView(APIView):
    """
    Detail view for single transaction.
    Used by the mobile client to delete a transaction.
    """
    permission_classes = [IsAuthenticated]

    def get_object(self, pk, user):
        return Transaction.objects.filter(pk=pk, user=user).first()

    def delete(self, request, pk):
        transaction = self.get_object(pk, request.user)
        if not transaction:
            return Response({"detail": "Not found"}, status=404)
        # Roll back wallet balance according to transaction type
        wallet = transaction.wallet
        if transaction.type == "income":
            wallet.balance -= transaction.amount
        else:
            wallet.balance += transaction.amount
        wallet.save()
        transaction.delete()
        return Response(status=204)

# =========================
# Budget CRUD
# =========================
class BudgetCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = BudgetSerializer(data=request.data, context={"request": request})
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=201)
        return Response(serializer.errors, status=400)

class BudgetDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        budget = Budget.objects.filter(pk=pk, user=request.user).first()
        if not budget:
            return Response({"detail": "Not found"}, status=404)
        serializer = BudgetSerializer(budget, data=request.data, partial=True, context={"request": request})
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=400)

    def delete(self, request, pk):
        budget = Budget.objects.filter(pk=pk, user=request.user).first()
        if not budget:
            return Response({"detail": "Not found"}, status=404)
        budget.delete()
        return Response(status=204)

# =========================
# Debt CRUD
# =========================
class DebtCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = DebtSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(user=request.user)
            return Response(serializer.data, status=201)
        return Response(serializer.errors, status=400)

# =========================
# Category CRUD
# =========================
class CategoryCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = CategorySerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(user=request.user)
            return Response(serializer.data, status=201)
        return Response(serializer.errors, status=400)

class CategoryDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        category = Category.objects.filter(pk=pk, user=request.user).first()
        if not category:
            return Response({"detail": "Not found"}, status=404)
        serializer = CategorySerializer(
            category, data=request.data, partial=True
        )
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=400)

    def delete(self, request, pk):
        category = Category.objects.filter(pk=pk, user=request.user).first()
        if not category:
            return Response({"detail": "Not found"}, status=404)
        category.delete()
        return Response(status=204)

# =========================
# Logout
# =========================
class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        token = request.data.get("refresh")
        if not token:
            return Response({"detail": "Refresh token required"}, status=400)
        RefreshToken(token).blacklist()
        return Response({"detail": "Logged out"})

# =========================
# User Profile
# =========================
@api_view(["GET", "PATCH"])
@permission_classes([IsAuthenticated])
def user_profile(request):
    if request.method == "PATCH":
        serializer = UserSerializer(request.user, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=400)
    serializer = UserSerializer(request.user)
    return Response(serializer.data)