def calculate_discount(price: float, percent: float) -> float:
    """Return discounted price after applying percentage (0-100)."""
    if price < 0:
        raise ValueError("price must be non-negative")
    if percent < 0 or percent > 100:
        raise ValueError("percent must be between 0 and 100")
    # Deliberate bug for OWL vertical slice: subtracts percent directly instead of percentage of price
    return round(price - percent, 2)


def format_currency(amount: float, symbol: str = "$") -> str:
    return f"{symbol}{amount:,.2f}"

