Set-Location "C:\Users\ogank\Documents\personal biz\Inventory App"
Write-Output "=== npm install ==="
npm install --no-audit --no-fund 2>&1 | Select-Object -Last 8
Write-Output "=== prisma generate ==="
npx prisma generate 2>&1 | Select-Object -Last 5
Write-Output "=== typecheck ==="
npx tsc --noEmit 2>&1 | Select-Object -First 60
Write-Output "=== lint ==="
npx eslint . 2>&1 | Select-Object -Last 60
Write-Output "=== test ==="
npx vitest run 2>&1 | Select-Object -Last 40
