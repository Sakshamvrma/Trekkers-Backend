# Test frontend to backend connectivity

Write-Host "Testing frontend to backend connectivity..." -ForegroundColor Green

# Test if React dev server is running on 3001
try {
    $reactResponse = Invoke-WebRequest -Uri "http://localhost:3001" -Method GET -TimeoutSec 5
    Write-Host "✅ React dev server is running on port 3001" -ForegroundColor Green
} catch {
    Write-Host "❌ React dev server is NOT running on port 3001" -ForegroundColor Red
}

# Test if backend is running on 3000
try {
    $backendResponse = Invoke-WebRequest -Uri "http://localhost:3000/api/v1/tours" -Method GET -TimeoutSec 5
    Write-Host "✅ Backend API is running on port 3000" -ForegroundColor Green
} catch {
    Write-Host "❌ Backend API is NOT running on port 3000" -ForegroundColor Red
}

# Test if React can proxy to backend (this simulates what the frontend does)
try {
    $proxyResponse = Invoke-WebRequest -Uri "http://localhost:3001/api/v1/tours" -Method GET -TimeoutSec 5
    Write-Host "✅ React proxy to backend is working" -ForegroundColor Green
} catch {
    Write-Host "❌ React proxy to backend is NOT working" -ForegroundColor Red
    Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Yellow
}

Write-Host "`nConnectivity test complete!" -ForegroundColor Cyan
