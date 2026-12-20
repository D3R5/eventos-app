param([switch]$Registro)

$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Join-Path $PSScriptRoot '../..')
npm.cmd run test:build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$passwords = @{}
try {
    if ($Registro) {
        if ((Read-Host 'Usa un correo nuevo de prueba y elimina esa cuenta al terminar desde Authentication. Escribe CONFIRMO para continuar') -cne 'CONFIRMO') { exit 1 }
        $email = Read-Host 'Correo nuevo de prueba con buzon accesible'
        $secure = Read-Host 'Clave de la cuenta temporal (oculta)' -AsSecureString
        try {
            $handle = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
            try {
                $passwords.email = $email
                $passwords.password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($handle)
            } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($handle) }
        } finally { $secure.Dispose() }
        $passwords | ConvertTo-Json -Compress | node tests/diego/supabase.integration.cjs --registro
        exit $LASTEXITCODE
    }
    foreach ($account in @('propietario@example.com', 'asistente@example.com')) {
        $secure = Read-Host "Clave de prueba de $account (oculta)" -AsSecureString
        try {
            if ($secure.Length -eq 0) { throw 'La clave de prueba no puede quedar vacia.' }
            $handle = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
            try { $passwords[$account] = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($handle) }
            finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($handle) }
        } finally { $secure.Dispose() }
    }
    $passwords | ConvertTo-Json -Compress | node tests/diego/supabase.integration.cjs
    exit $LASTEXITCODE
} finally { $passwords.Clear() }
