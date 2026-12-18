import pytest
from billing import calculate_discount, format_currency


def test_calculate_discount_ten_percent():
    assert calculate_discount(200.0, 10.0) == 180.0


def test_calculate_discount_zero():
    assert calculate_discount(50.0, 0.0) == 50.0


def test_calculate_discount_invalid_percent():
    with pytest.raises(ValueError):
        calculate_discount(100.0, 150.0)


def test_format_currency():
    assert format_currency(1234.5) == "$1,234.50"

