# API Testing Guide

## 📋 Test Structure

The API includes comprehensive unit tests covering:

- **Routes** (`test_user_routes.py`): Tests for all API endpoints
- **Services** (`test_user_service.py`): Tests for Keycloak integration logic
- **Models** (`test_user_models.py`): Tests for data validation
- **Main App** (`test_main.py`): Tests for FastAPI application setup

## 🚀 Running Tests

### Using Docker (Recommended for Development)

If you're using `docker-compose.dev.yml`:

```bash
cd deployment
docker compose -f docker-compose.dev.yml exec api uv run pytest --cov-report xml:../coverage.xml --cov=src
```

For more detailed output:

```bash
docker compose -f docker-compose.dev.yml exec api uv run pytest --cov=src --cov-report=term-missing -v
```

### Local Development (without Docker)

Ensure you have the development dependencies installed:

```bash
cd api
uv sync --group dev
```

Run tests with coverage (Remenber to use docker):

```bash
uv run pytest --cov-report xml:../coverage.xml --cov=src
```

Or with detailed terminal output:

```bash
uv run pytest --cov=src --cov-report=term-missing --cov-report=html -v
```

### Run Specific Test Files

```bash
# Using Docker
docker compose -f docker-compose.dev.yml exec api uv run pytest tests/ -v

# Local
uv run pytest tests/test_user_routes.py -v

# Test only service
uv run pytest tests/test_user_service.py -v

# Test only models
uv run pytest tests/test_user_models.py -v
```

### Run Specific Test Classes

```bash
uv run pytest tests/test_user_routes.py::TestCreateUser -v
```

### Run Specific Test Methods

```bash
uv run pytest tests/test_user_routes.py::TestCreateUser::test_create_user_success -v
```

## 📊 Coverage Reports

After running tests, coverage reports are generated in multiple formats:

### Terminal Report
Displayed automatically after test execution showing:
- Line coverage percentage
- Missing lines for each module

### HTML Report
Open in browser for detailed interactive coverage:

```bash
open htmlcov/index.html  # macOS
xdg-open htmlcov/index.html  # Linux
start htmlcov/index.html  # Windows
```

### XML Report
Generated as `coverage.xml` for CI/CD integration (SonarQube, Codecov, etc.)

## 🎯 Coverage Goals

- **Target**: 80% minimum coverage
- **Current**: Check by running tests
- Tests are configured to fail if coverage drops below 80%

## 🧪 Test Categories

Tests use markers for organization:

```bash
# Run only unit tests
pytest -m unit

# Run only integration tests
pytest -m integration

# Run only slow tests
pytest -m slow
```

## 🔧 Pytest Configuration

Configuration is in `pytest.ini`:
- Automatically discovers tests in `tests/` directory
- Runs coverage analysis on `src/` directory
- Generates reports in multiple formats
- Fails if coverage < 80%

## 📝 Writing New Tests

### Test Structure

```python
"""
Description of what this test file covers
"""
import pytest
from unittest.mock import Mock, patch


class TestFeatureName:
    """Tests for FeatureName"""
    
    @pytest.fixture
    def setup_data(self):
        """Fixture for test data"""
        return {"key": "value"}
    
    def test_something_success(self, setup_data):
        """Test successful scenario"""
        # Arrange
        input_data = setup_data
        
        # Act
        result = function_to_test(input_data)
        
        # Assert
        assert result == expected_value
    
    def test_something_failure(self):
        """Test failure scenario"""
        # Arrange, Act, Assert
        with pytest.raises(ExpectedException):
            function_to_test(invalid_input)
```

### Best Practices

1. **Use descriptive test names**: `test_create_user_success` vs `test_1`
2. **Follow AAA pattern**: Arrange, Act, Assert
3. **Mock external dependencies**: Keycloak, database, etc.
4. **Test edge cases**: Empty inputs, invalid data, errors
5. **Keep tests independent**: Each test should work in isolation
6. **Use fixtures**: For common setup and test data

## 🐛 Debugging Tests

### Run with detailed output

```bash
docker compose -f docker-compose.dev.yml exec api uv run pytest  tests/ -vv --tb=long
```

### Run with print statements

```bash
udocker compose -f docker-compose.dev.yml exec api v run pytest  tests/ -s
```

### Drop into debugger on failure

```bash
docker compose -f docker-compose.dev.yml exec api uv run pytest  tests/ --pdb
```

## 🔄 Continuous Integration

Tests run in CI/CD pipelines using the SonarCloud command:

```bash
docker compose -f docker-compose.dev.yml exec api uv run pytest tests/ --cov-report xml:../coverage.xml --cov=src
```

The `coverage.xml` file is uploaded to SonarCloud for analysis.
