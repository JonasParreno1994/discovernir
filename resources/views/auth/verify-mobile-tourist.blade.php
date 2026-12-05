<!DOCTYPE html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Verify your Discover NIR email</title>
        <style>
            body { margin: 0; background: #f6f7f5; color: #16201e; font: 1rem/1.5 system-ui, sans-serif; }
            main { box-sizing: border-box; max-width: 34rem; margin: 3rem auto; padding: 2rem; }
            h1 { color: #12655a; line-height: 1.2; }
            button { border: 0; border-radius: .5rem; padding: .75rem 1rem; background: #12655a; color: white; font: inherit; cursor: pointer; }
        </style>
    </head>
    <body>
        <main>
            @if ($verified)
                <h1>Email verified</h1>
                @if ($enterprise)
                    <p>Return to the Tourism Enterprise area in the Discover NIR app.</p>
                @else
                    <p>Return to your Tourist Account in the Discover NIR app to view your QR code.</p>
                @endif
            @else
                <h1>Verify your email</h1>
                <p>Confirm this email address for your Discover NIR {{ $enterprise ? 'Tourism Enterprise account' : 'Tourist Account' }}.</p>
                <form method="post">
                    @csrf
                    <button type="submit">Verify email</button>
                </form>
            @endif
        </main>
    </body>
</html>
