param(
    [string]$BaseUrl = "http://localhost:9000"
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Net.Http

# 1. Validate Base URL
$parsedUri = $null
if (-not [System.Uri]::TryCreate($BaseUrl.TrimEnd("/"), [System.UriKind]::Absolute, [ref]$parsedUri) -or
    ($parsedUri.Scheme -ne "http" -and $parsedUri.Scheme -ne "https")) {
    Write-Host "[FAIL] Invalid SonarQube Base URL: '$BaseUrl' (must be http:// or https://)" -ForegroundColor Red
    exit 2
}
$normalizedBase = $parsedUri.AbsoluteUri.TrimEnd("/")

# 2. Read token securely without echoing
$secureToken = Read-Host -Prompt "Enter local SonarQube User Token (input hidden)" -AsSecureString
$bstr = [System.IntPtr]::Zero
$token = $null

try {
    $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureToken)
    $token = [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)

    if ([string]::IsNullOrEmpty($token)) {
        Write-Host "[FAIL] Token is empty." -ForegroundColor Red
        exit 2
    }

    Write-Host "Token length: $($token.Length) characters"

    # 3. Detect control characters and unexpected whitespace without silently stripping
    $badChars = @()
    for ($i = 0; $i -lt $token.Length; $i++) {
        $ch = $token[$i]
        if ([char]::IsControl($ch)) {
            $badChars += "pos $i (control U+$('{0:X4}' -f [int]$ch)))"
        } elseif ([char]::IsWhiteSpace($ch)) {
            $badChars += "pos $i (whitespace U+$('{0:X4}' -f [int]$ch)))"
        }
    }

    if ($badChars.Count -gt 0) {
        Write-Host "[FAIL] Malformed token: detected $($badChars.Count) control/whitespace character(s): $($badChars -join ', ')" -ForegroundColor Red
        Write-Host "       Re-copy the token cleanly without trailing newlines or spaces." -ForegroundColor Yellow
        exit 2
    }

    # 4. Call GET /api/authentication/validate via .NET HttpClient
    $handler = New-Object System.Net.Http.HttpClientHandler
    $client = New-Object System.Net.Http.HttpClient($handler)
    $client.Timeout = [System.TimeSpan]::FromSeconds(10)

    try {
        $request = New-Object System.Net.Http.HttpRequestMessage([System.Net.Http.HttpMethod]::Get, "$normalizedBase/api/authentication/validate")
        try {
            $request.Headers.Authorization = New-Object System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", $token)
        } catch [System.FormatException], [System.ArgumentException] {
            Write-Host "[FAIL] Malformed Authorization header: $($_.Exception.Message)" -ForegroundColor Red
            exit 2
        }

        $response = $client.SendAsync($request).GetAwaiter().GetResult()
        $statusCode = [int]$response.StatusCode
        $body = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()

        Write-Host "HTTP Status: $statusCode"
        Write-Host "Response Body: $body"

        if ($statusCode -eq 200) {
            try {
                $json = $body | ConvertFrom-Json
                if ($json.valid -eq $true) {
                    Write-Host "[PASS] Successful authentication (valid: true)." -ForegroundColor Green
                    exit 0
                } else {
                    Write-Host "[FAIL] Invalid token: SonarQube returned valid=false. Verify this User Token was generated on $normalizedBase (not SonarCloud) and has not been revoked." -ForegroundColor Red
                    exit 1
                }
            } catch {
                Write-Host "[FAIL] Unexpected non-JSON 200 response from $normalizedBase/api/authentication/validate." -ForegroundColor Red
                exit 1
            }
        } elseif ($statusCode -eq 401 -or $statusCode -eq 403) {
            Write-Host "[FAIL] Unauthorized ($statusCode) from SonarQube." -ForegroundColor Red
            exit 1
        } elseif ($statusCode -ge 500) {
            Write-Host "[FAIL] Server unavailable ($statusCode)." -ForegroundColor Red
            exit 3
        } else {
            Write-Host "[FAIL] Unexpected HTTP status: $statusCode" -ForegroundColor Red
            exit 1
        }
    } catch [System.Net.Http.HttpRequestException] {
        $msg = $_.Exception.Message
        if ($_.Exception.InnerException) { $msg = "$msg ($($_.Exception.InnerException.Message))" }
        Write-Host "[FAIL] Connection refused or network error reaching ${normalizedBase}: $msg" -ForegroundColor Red
        exit 3
    } catch [System.Threading.Tasks.TaskCanceledException] {
        Write-Host "[FAIL] Server unavailable: request to $normalizedBase timed out." -ForegroundColor Red
        exit 3
    } finally {
        $client.Dispose()
    }
} finally {
    if ($bstr -ne [System.IntPtr]::Zero) {
        [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
    $token = $null
    if ($secureToken) { $secureToken.Dispose() }
}

