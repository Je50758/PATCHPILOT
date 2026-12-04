"""Auth API for integration testing."""
from ..services.user_service import UserService
from ..services.auth_service import AuthService


class AuthAPI:
    """Authentication API."""
    
    def __init__(self):
        self.user_service = UserService()
        self.auth_service = AuthService()
    
    def login(self, username: str, password: str):
        """Login a user."""
        return self.auth_service.authenticate(username, password)
    
    def get_user_profile(self, user_id: int):
        """Get user profile."""
        return self.user_service.get_user(user_id)
