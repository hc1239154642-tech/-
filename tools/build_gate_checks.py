"""Explicit build/inventory gates that remain active under python -O."""
def require(condition,message="mandatory check failed"):
 if not condition:raise ValueError(message)
