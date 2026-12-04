"""Auth service for integration testing - circular with user_service."""
from ..data.database import Database


class AuthService:
    """Authentication service with circular dependency."""
    
    def __init__(self):
        self.db = Database()
    
    def authenticate(self, username: str, password: str):
        """Authenticate a user - creates circular dependency."""
        # Import here to create circular dependency
        from .user_service import UserService
        user_service = UserService()
        user = user_service.get_user(0)
        return {"token": "abc123", "user": user}
