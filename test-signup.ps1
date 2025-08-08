# Test the signup API endpoint

Write-Host "Testing signup API..." -ForegroundColor Green

$signupData = @{
    name = "Test User"
    email = "testuser$(Get-Random)@example.com"
    password = "password123"
    passwordConfirm = "password123"
} | ConvertTo-Json

try {
    $response = Invoke-RestMethod -Uri "http://localhost:3000/api/v1/users/signup" `
                                  -Method POST `
                                  -Body $signupData `
                                  -ContentType "application/json"
    
    Write-Host "SUCCESS: User created!" -ForegroundColor Green
    Write-Host "Token: $($response.token)" -ForegroundColor Yellow
    Write-Host "User: $($response.data.user.name) - $($response.data.user.email)" -ForegroundColor Cyan
} 
catch {
    Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Status Code: $($_.Exception.Response.StatusCode)" -ForegroundColor Red
    
    if ($_.Exception.Response) {
        $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
        $responseBody = $reader.ReadToEnd()
        Write-Host "Response Body: $responseBody" -ForegroundColor Yellow
    }
}
