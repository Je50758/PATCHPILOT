"""Base classes for services."""


class BaseService:
    """Base service class."""
    
    def __init__(self):
        self.initialized = True
    
    def validate(self):
        """Validate service state."""
        return self.initialized
