#Requires -Version 7.0
param([string] $BaseUrl = 'http://localhost:5148')

$ErrorActionPreference = 'Stop'
$script:Passed = 0
$BaseUrl = $BaseUrl.TrimEnd('/')

function Check([bool] $Condition, [string] $Message) {
    if (-not $Condition) { throw $Message }
    $script:Passed++
    Write-Host "PASS $Message"
}

function Send-Api([string] $Method, [string] $Path, [int] $ExpectedStatus, $Body, [string] $Token) {
    $request = @{
        Method = $Method
        Uri = "$BaseUrl$Path"
        SkipHttpErrorCheck = $true
        TimeoutSec = 15
    }
    if ($Token) { $request.Headers = @{ Authorization = "Bearer $Token" } }
    if ($null -ne $Body) {
        $request.ContentType = 'application/json'
        $request.Body = $Body | ConvertTo-Json -Depth 5 -Compress
    }
    $response = Invoke-WebRequest @request
    Check ($response.StatusCode -eq $ExpectedStatus) "$Method $Path returned $ExpectedStatus (actual $($response.StatusCode))"
    return $response
}

function Read-Json($Response) {
    ConvertFrom-Json -InputObject $Response.Content -NoEnumerate
}

$auth = '/api/auth'
$tasks = '/api/tasks'
$suffix = [guid]::NewGuid().ToString('N').Substring(0, 12)
$password = "Test-password-$suffix"
$alice = @{ username = "alice-$suffix"; email = "alice-$suffix@example.test"; password = $password }
$bob = @{ username = "bob-$suffix"; email = "bob-$suffix@example.test"; password = $password }

foreach ($route in @('/', '/login', '/signup', '/overview', '/tasks')) {
    $page = Send-Api GET $route 200
    Check ($page.Content -match '<title>Ammar Abusafieh</title>' -and
        [string]$page.Headers['Cache-Control'] -match '\bno-cache\b') "Website route $route returns a revalidating HTML shell"
}
$icon = Send-Api GET '/favicon.png' 200
Check ([string]$icon.Headers['Content-Type'] -match '^image/png') 'Browser icon is served as PNG'
$art = Send-Api GET '/workspace-still-life.jpg' 200
Check ([string]$art.Headers['Content-Type'] -match '^image/jpeg') 'Interactive background image is bundled and served locally'
$null = Send-Api GET '/api/unmapped' 404

$spec = Read-Json (Send-Api GET '/swagger/v1/swagger.json' 200)
Check ($spec.info.title -ceq 'Ammar Abusafieh API') 'Swagger exposes the renamed project'
Check (@($spec.paths.PSObject.Properties).Count -eq 7) 'Swagger describes all seven endpoints'
Check ($spec.components.securitySchemes.Bearer.scheme -eq 'bearer') 'Swagger defines bearer authentication'
$null = Send-Api GET "$tasks/GetByCriteria" 401
$null = Send-Api POST "$auth/Signup" 400 @{ username = ' '; email = 'invalid'; password = 'short' }

$aliceUser = Read-Json (Send-Api POST "$auth/Signup" 201 $alice)
$bobUser = Read-Json (Send-Api POST "$auth/Signup" 201 $bob)
Check ($aliceUser.id -gt 0 -and $bobUser.id -ne $aliceUser.id -and
    $null -eq $aliceUser.PSObject.Properties['hashedPassword']) 'Signup exposes a public user DTO'

$null = Send-Api POST "$auth/Signup" 409 @{
    username = "new-$suffix"; email = $alice.email.ToUpperInvariant(); password = $password
}
$null = Send-Api POST "$auth/Signup" 409 @{
    username = $alice.username.ToUpperInvariant(); email = "other-$suffix@example.test"; password = $password
}
$null = Send-Api POST "$auth/Login" 401 @{ email = $alice.email; password = 'wrong-password' }
$aliceToken = (Read-Json (Send-Api POST "$auth/Login" 200 @{
    email = $alice.email.ToUpperInvariant(); password = $password
})).token
$bobToken = (Read-Json (Send-Api POST "$auth/Login" 200 @{ email = $bob.email; password = $password })).token
$payload = $aliceToken.Split('.')[1].Replace('-', '+').Replace('_', '/')
$payload = $payload.PadRight([int]([math]::Ceiling($payload.Length / 4.0) * 4), '=')
$claims = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload)) | ConvertFrom-Json
Check ($claims.UserId -eq $aliceUser.id -and $claims.Username -ceq $alice.username -and
    $claims.Email -ceq $alice.email) 'JWT contains all three required claims'

$sample = @{
    title = 'Review the report'
    fromDate = '2026-12-07T09:00:00+03:00'
    toDate = '2026-12-07T06:00:00Z'
}
$null = Send-Api POST "$tasks/Add" 400 @{ title = 'missing dates' } $aliceToken
$null = Send-Api POST "$tasks/Add" 400 @{
    title = 'Dates backwards'; fromDate = $sample.toDate; toDate = '2026-12-06T06:00:00Z'
} $aliceToken
$null = Send-Api POST "$tasks/Add" 400 ($sample + @{ statusId = 1 }) $aliceToken
$null = Send-Api POST "$tasks/Add" 400 ($sample + @{ statusId = 99 }) $aliceToken

$created = Send-Api POST "$tasks/Add" 201 $sample $aliceToken
$task = Read-Json $created
$id = $task.id
$expectedStart = [DateTimeOffset]::Parse($sample.toDate).UtcDateTime
$hasDefaults = $task.userId -eq $aliceUser.id -and $task.statusId -eq 2 -and
    $null -eq $task.description -and ([DateTimeOffset]$task.fromDate).UtcDateTime -eq $expectedStart
Check $hasDefaults 'Creation uses the token owner, defaults to Initiated, and accepts equal instants and null description'
Check ([string]$created.Headers.Location[0] -like "*/GetById/$id") 'Creation returns the task location'

$bobTask = Read-Json (Send-Api POST "$tasks/Add" 201 ($sample + @{ statusId = 3 }) $bobToken)
Check ($bobTask.statusId -eq 3) 'In Progress is a valid task status'
$null = Send-Api GET "$tasks/GetById/$id" 200 $null $aliceToken
$null = Send-Api GET "$tasks/GetById/$id" 400 $null $bobToken
$null = Send-Api PUT "$tasks/Update" 400 ($sample + @{ id = $id; statusId = 4 }) $bobToken
$null = Send-Api DELETE "$tasks/Delete/$id" 400 $null $bobToken
$bobList = Read-Json (Send-Api GET "$tasks/GetByCriteria" 200 $null $bobToken)
Check ($bobList.Count -eq 1 -and $bobList[0].id -eq $bobTask.id) 'Each user sees only their own tasks'

$completed = Read-Json (Send-Api PUT "$tasks/Update" 200 ($sample + @{
    id = $id; statusId = 4; description = 'Checked'
}) $aliceToken)
Check ($completed.statusId -eq 4 -and $completed.description -eq 'Checked') 'Update persists Completed status and description'
$matches = Read-Json (Send-Api GET "$tasks/GetByCriteria?title=REPORT&statusId=4" 200 $null $aliceToken)
Check ($matches.Count -eq 1 -and $matches[0].id -eq $id) 'Title and status filters match together'
$noMatches = Read-Json (Send-Api GET "$tasks/GetByCriteria?title=REPORT&statusId=3" 200 $null $aliceToken)
Check ($noMatches.Count -eq 0) 'Status filter excludes nonmatching tasks'

$cancelled = Read-Json (Send-Api PUT "$tasks/Update" 200 ($sample + @{ id = $id; statusId = 5 }) $aliceToken)
$preserved = Read-Json (Send-Api PUT "$tasks/Update" 200 ($sample + @{ id = $id }) $aliceToken)
Check ($cancelled.statusId -eq 5 -and $preserved.statusId -eq 5) 'Cancelled is valid and omitting status preserves it'
$null = Send-Api DELETE "$tasks/Delete/$id" 204 $null $aliceToken
$null = Send-Api GET "$tasks/GetById/$id" 404 $null $aliceToken
$null = Send-Api PUT "$tasks/Update" 404 ($sample + @{ id = $id }) $aliceToken
$null = Send-Api DELETE "$tasks/Delete/$id" 404 $null $aliceToken
$null = Send-Api DELETE "$tasks/Delete/$($bobTask.id)" 204 $null $bobToken

Write-Host "$script:Passed checks passed."
