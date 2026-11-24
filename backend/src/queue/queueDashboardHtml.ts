export function renderQueueDashboardHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Mail Dispatch Engine</title>
  <link rel="icon" type="image/svg+xml" href="http://localhost:3000/favicon.svg">
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://unpkg.com/lucide@latest"></script>
  <script>
    tailwind.config = {
      theme: {
        extend: {
          fontFamily: {
            sans: ['-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', '"Helvetica Neue"', 'Arial', 'sans-serif'],
            mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace']
          },
          colors: {
            brand: {
              50: '#f0fdf4',
              100: '#dcfce7',
              200: '#bbf7d0',
              500: '#00a854',
              600: '#009048',
              700: '#00753b'
            }
          }
        }
      }
    };
  </script>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
      text-rendering: optimizeLegibility;
      letter-spacing: -0.011em;
      color: #0d0d0d;
    }
    h1, h2, h3, h4, h5, h6 {
      letter-spacing: -0.02em;
      font-weight: 600;
      color: #0d0d0d;
    }
    p, span, button, input, td, th {
      letter-spacing: -0.008em;
    }
    .mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      letter-spacing: -0.02em;
    }
    @keyframes pulse-subtle {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.4; }
    }
    .animate-pulse-subtle { animation: pulse-subtle 2s cubic-bezier(0.4, 0, 0.6, 1) infinite; }
  </style>
</head>
<body class="bg-[#fafafa] text-[#0d0d0d] min-h-screen flex flex-col antialiased selection:bg-emerald-100 selection:text-emerald-900">

  <div id="toast-container" class="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none"></div>

  <header class="bg-white border-b border-zinc-200/80 sticky top-0 z-30 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
    <div class="max-w-7xl mx-auto px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div class="flex items-center gap-2.5">
        <a href="http://localhost:3000/dashboard" class="flex items-center hover:opacity-85 transition-opacity" title="Back to Mail Dispatch">
          <svg class="h-8 w-auto text-zinc-900" viewBox="19.3 1 94.5 26.5" height="32" fill="currentColor">
            <path d="M 26.347656 1.355469 C 25.621094 1.355469 24.992188 1.730469 24.636719 2.300781 L 19.300781 11.40625 L 24.636719 20.515625 C 24.992188 21.082031 25.621094 21.472656 26.347656 21.472656 L 36.410156 21.472656 C 37.523438 21.472656 38.421875 20.570312 38.421875 19.457031 L 38.421875 3.355469 C 38.421875 2.246094 37.523438 1.34375 36.410156 1.34375 Z M 31.378906 11.40625 L 26.179688 19.71875 L 21.3125 11.40625 L 26.179688 3.09375 Z M 31.378906 11.40625 " fill-opacity="1" fill-rule="nonzero"/>
            <g transform="translate(39.141531, 20.685486)"><path d="M 1.296875 -16.546875 C 1.296875 -17.203125 1.28125 -17.734375 1.25 -18.140625 C 1.21875 -18.554688 1.15625 -18.90625 1.0625 -19.1875 C 0.96875 -19.476562 0.832031 -19.773438 0.65625 -20.078125 L 5.015625 -20.078125 C 7.097656 -20.078125 8.742188 -19.191406 9.953125 -17.421875 C 11.160156 -15.660156 11.765625 -13.171875 11.765625 -9.953125 C 11.765625 -6.742188 11.160156 -4.28125 9.953125 -2.5625 C 8.742188 -0.851562 7.097656 0 5.015625 0 L 0.65625 0 C 0.925781 -0.457031 1.097656 -0.953125 1.171875 -1.484375 C 1.253906 -2.023438 1.296875 -2.773438 1.296875 -3.734375 Z M 4.671875 -19.078125 L 4.671875 -1 C 5.328125 -1 5.875 -1.203125 6.3125 -1.609375 C 6.75 -2.023438 7.101562 -2.566406 7.375 -3.234375 C 7.65625 -3.910156 7.867188 -4.644531 8.015625 -5.4375 C 8.160156 -6.226562 8.253906 -7.015625 8.296875 -7.796875 C 8.347656 -8.585938 8.375 -9.285156 8.375 -9.890625 C 8.375 -10.503906 8.347656 -11.210938 8.296875 -12.015625 C 8.253906 -12.816406 8.160156 -13.628906 8.015625 -14.453125 C 7.867188 -15.273438 7.65625 -16.035156 7.375 -16.734375 C 7.101562 -17.429688 6.75 -17.992188 6.3125 -18.421875 C 5.875 -18.859375 5.328125 -19.078125 4.671875 -19.078125 Z M 4.671875 -19.078125 "/></g>
            <g transform="translate(51.588897, 20.685486)"><path d="M 0.453125 -13.390625 L 4.46875 -13.390625 L 4.46875 -3.53125 C 4.46875 -2.570312 4.503906 -1.859375 4.578125 -1.390625 C 4.660156 -0.921875 4.835938 -0.457031 5.109375 0 L 0.453125 0 C 0.722656 -0.457031 0.894531 -0.921875 0.96875 -1.390625 C 1.050781 -1.859375 1.09375 -2.570312 1.09375 -3.53125 L 1.09375 -9.890625 C 1.09375 -10.847656 1.050781 -11.554688 0.96875 -12.015625 C 0.894531 -12.472656 0.722656 -12.929688 0.453125 -13.390625 Z M 0.375 -16.1875 C 0.375 -16.675781 0.597656 -17.097656 1.046875 -17.453125 C 1.492188 -17.804688 2.070312 -17.984375 2.78125 -17.984375 C 3.507812 -17.984375 4.097656 -17.804688 4.546875 -17.453125 C 4.992188 -17.097656 5.21875 -16.675781 5.21875 -16.1875 C 5.21875 -15.6875 4.992188 -15.257812 4.546875 -14.90625 C 4.097656 -14.550781 3.507812 -14.375 2.78125 -14.375 C 2.070312 -14.375 1.492188 -14.550781 1.046875 -14.90625 C 0.597656 -15.257812 0.375 -15.6875 0.375 -16.1875 Z M 0.375 -16.1875 "/></g>
            <g transform="translate(56.837382, 20.685486)"><path d="M 0.65625 -10.046875 C 0.65625 -10.960938 0.816406 -11.675781 1.140625 -12.1875 C 1.472656 -12.707031 1.878906 -13.070312 2.359375 -13.28125 C 2.847656 -13.488281 3.332031 -13.59375 3.8125 -13.59375 C 4.363281 -13.59375 4.757812 -13.578125 5 -13.546875 C 5.238281 -13.523438 5.472656 -13.492188 5.703125 -13.453125 C 5.929688 -13.410156 6.304688 -13.390625 6.828125 -13.390625 C 7.398438 -13.390625 7.894531 -13.46875 8.3125 -13.625 C 8.445312 -13.238281 8.472656 -12.804688 8.390625 -12.328125 C 8.304688 -11.859375 8.113281 -11.445312 7.8125 -11.09375 C 7.519531 -10.738281 7.125 -10.5625 6.625 -10.5625 C 6.207031 -10.5625 5.882812 -10.679688 5.65625 -10.921875 C 5.4375 -11.160156 5.257812 -11.4375 5.125 -11.75 C 5 -12.0625 4.84375 -12.335938 4.65625 -12.578125 C 4.476562 -12.816406 4.195312 -12.9375 3.8125 -12.9375 C 3.414062 -12.9375 3.15625 -12.757812 3.03125 -12.40625 C 2.90625 -12.050781 2.84375 -11.722656 2.84375 -11.421875 C 2.84375 -10.878906 3.039062 -10.398438 3.4375 -9.984375 C 3.84375 -9.578125 4.34375 -9.179688 4.9375 -8.796875 C 5.53125 -8.421875 6.117188 -8.003906 6.703125 -7.546875 C 7.285156 -7.085938 7.773438 -6.550781 8.171875 -5.9375 C 8.578125 -5.320312 8.78125 -4.578125 8.78125 -3.703125 C 8.78125 -2.835938 8.582031 -2.117188 8.1875 -1.546875 C 7.800781 -0.972656 7.285156 -0.535156 6.640625 -0.234375 C 6.003906 0.0546875 5.289062 0.203125 4.5 0.203125 C 3.925781 0.203125 3.429688 0.164062 3.015625 0.09375 C 2.609375 0.03125 2.253906 0 1.953125 0 C 1.796875 0 1.625 0.0078125 1.4375 0.03125 C 1.257812 0.0507812 1.113281 0.109375 1 0.203125 L 1 -5.453125 L 1.34375 -5.453125 C 1.34375 -5.046875 1.40625 -4.578125 1.53125 -4.046875 C 1.65625 -3.523438 1.851562 -3.015625 2.125 -2.515625 C 2.394531 -2.023438 2.742188 -1.613281 3.171875 -1.28125 C 3.597656 -0.957031 4.109375 -0.796875 4.703125 -0.796875 C 5.367188 -0.796875 5.800781 -0.988281 6 -1.375 C 6.207031 -1.757812 6.3125 -2.113281 6.3125 -2.4375 C 6.3125 -2.96875 6.117188 -3.429688 5.734375 -3.828125 C 5.347656 -4.222656 4.878906 -4.609375 4.328125 -4.984375 C 3.773438 -5.367188 3.21875 -5.78125 2.65625 -6.21875 C 2.09375 -6.664062 1.617188 -7.191406 1.234375 -7.796875 C 0.847656 -8.410156 0.65625 -9.160156 0.65625 -10.046875 Z M 0.65625 -10.046875 "/></g>
            <g transform="translate(65.929089, 20.685486)"><path d="M 0.375 -13.390625 L 4.390625 -13.390625 L 4.359375 -11.796875 C 4.515625 -12.347656 4.753906 -12.785156 5.078125 -13.109375 C 5.398438 -13.429688 5.832031 -13.59375 6.375 -13.59375 C 7.269531 -13.59375 8.039062 -13.289062 8.6875 -12.6875 C 9.34375 -12.09375 9.847656 -11.273438 10.203125 -10.234375 C 10.554688 -9.203125 10.734375 -8.046875 10.734375 -6.765625 C 10.734375 -5.410156 10.5625 -4.207031 10.21875 -3.15625 C 9.882812 -2.101562 9.414062 -1.28125 8.8125 -0.6875 C 8.21875 -0.09375 7.5 0.203125 6.65625 0.203125 C 5.945312 0.203125 5.382812 -0.0507812 4.96875 -0.5625 C 4.5625 -1.082031 4.359375 -1.640625 4.359375 -2.234375 L 4.359375 3.09375 C 4.359375 3.769531 4.375 4.3125 4.40625 4.71875 C 4.4375 5.125 4.5 5.472656 4.59375 5.765625 C 4.6875 6.066406 4.816406 6.375 4.984375 6.6875 L 0.375 6.6875 C 0.539062 6.375 0.664062 6.070312 0.75 5.78125 C 0.84375 5.5 0.898438 5.148438 0.921875 4.734375 C 0.953125 4.328125 0.96875 3.8125 0.96875 3.1875 L 0.96875 -9.875 C 0.96875 -10.820312 0.9375 -11.53125 0.875 -12 C 0.8125 -12.46875 0.644531 -12.929688 0.375 -13.390625 Z M 5.703125 -12.21875 C 5.398438 -12.21875 5.160156 -12.035156 4.984375 -11.671875 C 4.816406 -11.304688 4.6875 -10.859375 4.59375 -10.328125 C 4.5 -9.804688 4.4375 -9.269531 4.40625 -8.71875 C 4.375 -8.164062 4.359375 -7.679688 4.359375 -7.265625 C 4.359375 -6.859375 4.359375 -6.609375 4.359375 -6.515625 C 4.359375 -5.210938 4.421875 -4.1875 4.546875 -3.4375 C 4.671875 -2.695312 4.84375 -2.171875 5.0625 -1.859375 C 5.28125 -1.554688 5.535156 -1.40625 5.828125 -1.40625 C 6.171875 -1.40625 6.441406 -1.539062 6.640625 -1.8125 C 6.835938 -2.09375 6.976562 -2.601562 7.0625 -3.34375 C 7.15625 -4.09375 7.203125 -5.148438 7.203125 -6.515625 C 7.203125 -8.441406 7.09375 -9.878906 6.875 -10.828125 C 6.664062 -11.773438 6.273438 -12.238281 5.703125 -12.21875 Z M 5.703125 -12.21875 "/></g>
            <g transform="translate(77.1145, 20.685486)"><path d="M 3.765625 0.203125 C 2.898438 0.203125 2.164062 -0.234375 1.5625 -1.109375 C 0.957031 -1.992188 0.65625 -3.269531 0.65625 -4.9375 C 0.65625 -6.101562 0.816406 -7.0625 1.140625 -7.8125 C 1.472656 -8.570312 1.894531 -9.132812 2.40625 -9.5 C 2.925781 -9.875 3.472656 -10.0625 4.046875 -10.0625 C 4.640625 -10.0625 5.117188 -9.882812 5.484375 -9.53125 C 5.859375 -9.1875 6.101562 -8.765625 6.21875 -8.265625 C 6.257812 -8.453125 6.34375 -8.722656 6.46875 -9.078125 C 6.59375 -9.429688 6.722656 -9.8125 6.859375 -10.21875 C 6.992188 -10.632812 7.070312 -11.03125 7.09375 -11.40625 C 7.125 -11.78125 7.066406 -12.085938 6.921875 -12.328125 C 6.785156 -12.566406 6.492188 -12.6875 6.046875 -12.6875 C 5.703125 -12.6875 5.4375 -12.578125 5.25 -12.359375 C 5.070312 -12.148438 4.898438 -11.898438 4.734375 -11.609375 C 4.578125 -11.328125 4.378906 -11.082031 4.140625 -10.875 C 3.898438 -10.664062 3.550781 -10.5625 3.09375 -10.5625 C 2.582031 -10.5625 2.164062 -10.738281 1.84375 -11.09375 C 1.53125 -11.445312 1.332031 -11.859375 1.25 -12.328125 C 1.164062 -12.804688 1.1875 -13.238281 1.3125 -13.625 C 1.738281 -13.46875 2.265625 -13.390625 2.890625 -13.390625 C 3.296875 -13.390625 3.613281 -13.398438 3.84375 -13.421875 C 4.070312 -13.441406 4.269531 -13.46875 4.4375 -13.5 C 4.613281 -13.53125 4.820312 -13.550781 5.0625 -13.5625 C 5.300781 -13.582031 5.640625 -13.59375 6.078125 -13.59375 C 7.148438 -13.59375 7.957031 -13.378906 8.5 -12.953125 C 9.050781 -12.535156 9.425781 -11.976562 9.625 -11.28125 C 9.820312 -10.582031 9.910156 -9.816406 9.890625 -8.984375 C 9.878906 -8.160156 9.828125 -7.328125 9.734375 -6.484375 C 9.648438 -5.640625 9.609375 -4.863281 9.609375 -4.15625 C 9.609375 -3.851562 9.628906 -3.535156 9.671875 -3.203125 C 9.722656 -2.878906 9.828125 -2.609375 9.984375 -2.390625 C 10.140625 -2.171875 10.359375 -2.0625 10.640625 -2.0625 C 10.796875 -1.488281 10.679688 -0.96875 10.296875 -0.5 C 9.910156 -0.03125 9.394531 0.203125 8.75 0.203125 C 8.039062 0.203125 7.507812 0.0234375 7.15625 -0.328125 C 6.800781 -0.679688 6.519531 -1.144531 6.3125 -1.71875 C 6.125 -1.164062 5.847656 -0.707031 5.484375 -0.34375 C 5.117188 0.0195312 4.546875 0.203125 3.765625 0.203125 Z M 4.078125 -5.078125 C 4.078125 -4.140625 4.175781 -3.34375 4.375 -2.6875 C 4.570312 -2.039062 4.851562 -1.71875 5.21875 -1.71875 C 5.582031 -1.71875 5.820312 -2.039062 5.9375 -2.6875 C 6.050781 -3.34375 6.109375 -4.140625 6.109375 -5.078125 C 6.109375 -6.148438 6.066406 -6.921875 5.984375 -7.390625 C 5.898438 -7.859375 5.644531 -8.09375 5.21875 -8.09375 C 4.800781 -8.09375 4.503906 -7.859375 4.328125 -7.390625 C 4.160156 -6.921875 4.078125 -6.148438 4.078125 -5.078125 Z M 4.078125 -5.078125 "/></g>
            <g transform="translate(87.181277, 20.685486)"><path d="M 0.34375 -12.53125 L 0.375 -13.390625 C 0.96875 -13.390625 1.5 -13.535156 1.96875 -13.828125 C 2.4375 -14.128906 2.835938 -14.515625 3.171875 -14.984375 C 3.503906 -15.453125 3.773438 -15.941406 3.984375 -16.453125 C 4.191406 -16.972656 4.328125 -17.457031 4.390625 -17.90625 L 4.671875 -17.90625 C 4.671875 -17.039062 4.675781 -16.285156 4.6875 -15.640625 C 4.695312 -15.003906 4.703125 -14.253906 4.703125 -13.390625 L 5.796875 -13.390625 L 5.796875 -12.53125 L 4.703125 -12.53125 C 4.703125 -11.132812 4.703125 -9.75 4.703125 -8.375 C 4.703125 -7 4.703125 -5.613281 4.703125 -4.21875 C 4.703125 -3.914062 4.726562 -3.59375 4.78125 -3.25 C 4.84375 -2.914062 4.953125 -2.632812 5.109375 -2.40625 C 5.273438 -2.175781 5.503906 -2.0625 5.796875 -2.0625 C 5.953125 -1.488281 5.878906 -0.96875 5.578125 -0.5 C 5.285156 -0.03125 4.8125 0.203125 4.15625 -0.203125 C 3.46875 0.203125 2.921875 -0.0234375 2.515625 -0.484375 C 2.117188 -0.941406 1.832031 -1.5625 1.65625 -2.34375 C 1.488281 -3.132812 1.40625 -4.023438 1.40625 -5.015625 C 1.40625 -5.648438 1.40625 -6.390625 1.40625 -7.234375 C 1.40625 -8.085938 1.40625 -8.914062 1.40625 -9.71875 C 1.40625 -10.53125 1.40625 -11.203125 1.40625 -11.734375 C 1.40625 -12.265625 1.40625 -12.53125 1.40625 -12.53125 C 1.40625 -12.53125 1.316406 -12.53125 1.140625 -12.53125 C 0.972656 -12.53125 0.796875 -12.53125 0.609375 -12.53125 C 0.429688 -12.53125 0.34375 -12.53125 0.34375 -12.53125 Z M 0.34375 -12.53125 "/></g>
            <g transform="translate(93.032039, 20.685486)"><path d="M 0.796875 -6.71875 C 0.796875 -8.78125 1.179688 -10.441406 1.953125 -11.703125 C 2.734375 -12.960938 3.832031 -13.59375 5.25 -13.59375 C 6.550781 -13.59375 7.5 -13.191406 8.09375 -12.390625 C 8.6875 -11.585938 8.984375 -10.625 8.984375 -9.5 C 8.984375 -9.039062 8.925781 -8.585938 8.8125 -8.140625 C 8.695312 -7.703125 8.503906 -7.335938 8.234375 -7.046875 C 7.960938 -6.765625 7.609375 -6.625 7.171875 -6.625 C 6.804688 -6.625 6.492188 -6.742188 6.234375 -6.984375 C 5.984375 -7.222656 5.859375 -7.640625 5.859375 -8.234375 C 5.859375 -8.617188 5.945312 -8.992188 6.125 -9.359375 C 6.300781 -9.734375 6.476562 -10.09375 6.65625 -10.4375 C 6.820312 -10.78125 6.910156 -11.148438 6.921875 -11.546875 C 6.929688 -11.941406 6.859375 -12.273438 6.703125 -12.546875 C 6.554688 -12.828125 6.3125 -12.96875 5.96875 -12.96875 C 5.601562 -12.96875 5.304688 -12.78125 5.078125 -12.40625 C 4.847656 -12.03125 4.664062 -11.535156 4.53125 -10.921875 C 4.394531 -10.316406 4.300781 -9.671875 4.25 -8.984375 C 4.207031 -8.296875 4.1875 -7.632812 4.1875 -7 C 4.1875 -5.675781 4.316406 -4.648438 4.578125 -3.921875 C 4.847656 -3.203125 5.179688 -2.691406 5.578125 -2.390625 C 5.972656 -2.097656 6.351562 -1.953125 6.71875 -1.953125 C 7.175781 -1.953125 7.535156 -2.113281 7.796875 -2.4375 C 8.066406 -2.757812 8.273438 -3.132812 8.421875 -3.5625 C 8.566406 -4 8.65625 -4.378906 8.6875 -4.703125 C 8.726562 -5.023438 8.75 -5.1875 8.75 -5.1875 L 9.09375 -5.1875 C 9.09375 -4.175781 8.96875 -3.257812 8.71875 -2.4375 C 8.46875 -1.613281 8.0625 -0.96875 7.5 -0.5 C 6.9375 -0.03125 6.1875 0.203125 5.25 0.203125 C 3.832031 0.203125 2.734375 -0.429688 1.953125 -1.703125 C 1.179688 -2.972656 0.796875 -4.644531 0.796875 -6.71875 Z M 0.796875 -6.71875 "/></g>
            <g transform="translate(102.439238, 20.685486)"><path d="M 4.984375 0 L 0.375 0 C 0.644531 -0.457031 0.8125 -0.921875 0.875 -1.390625 C 0.9375 -1.859375 0.96875 -2.570312 0.96875 -3.53125 L 0.96875 -16.578125 C 0.96875 -17.234375 0.953125 -17.757812 0.921875 -18.15625 C 0.898438 -18.5625 0.84375 -18.90625 0.75 -19.1875 C 0.664062 -19.476562 0.539062 -19.773438 0.375 -20.078125 L 4.359375 -20.078125 L 4.359375 -11.390625 C 4.535156 -12.035156 4.894531 -12.5625 5.4375 -12.96875 C 5.976562 -13.382812 6.578125 -13.59375 7.234375 -13.59375 C 7.765625 -13.59375 8.269531 -13.476562 8.75 -13.25 C 9.226562 -13.019531 9.625 -12.617188 9.9375 -12.046875 C 10.25 -11.472656 10.40625 -10.660156 10.40625 -9.609375 C 10.40625 -9.242188 10.398438 -8.539062 10.390625 -7.5 C 10.390625 -6.457031 10.390625 -5.132812 10.390625 -3.53125 C 10.390625 -2.570312 10.425781 -1.859375 10.5 -1.390625 C 10.570312 -0.921875 10.742188 -0.457031 11.015625 0 L 6.375 0 C 6.632812 -0.457031 6.800781 -0.921875 6.875 -1.390625 C 6.957031 -1.859375 7 -2.570312 7 -3.53125 C 7 -3.78125 7 -4.148438 7 -4.640625 C 7 -5.140625 6.992188 -5.6875 6.984375 -6.28125 C 6.972656 -6.875 6.96875 -7.425781 6.96875 -7.9375 C 6.96875 -8.457031 6.96875 -8.851562 6.96875 -9.125 C 6.96875 -10.15625 6.9375 -10.90625 6.875 -11.375 C 6.820312 -11.84375 6.597656 -12.078125 6.203125 -12.078125 C 5.816406 -12.078125 5.503906 -11.875 5.265625 -11.46875 C 5.023438 -11.070312 4.835938 -10.546875 4.703125 -9.890625 C 4.566406 -9.242188 4.472656 -8.554688 4.421875 -7.828125 C 4.378906 -7.097656 4.359375 -6.398438 4.359375 -5.734375 L 4.359375 -3.53125 C 4.359375 -2.570312 4.394531 -1.859375 4.46875 -1.390625 C 4.550781 -0.921875 4.722656 -0.457031 4.984375 0 Z M 4.984375 0 "/></g>
          </svg>
        </a>
        <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-zinc-100 text-zinc-800 border border-zinc-200/90 shadow-2xs">
          Engine
        </span>
      </div>

      <div class="flex items-center gap-2.5 flex-wrap">
        <button id="live-toggle-btn" onclick="toggleLiveSync()" class="px-3 py-1.5 rounded-xl text-xs font-medium border flex items-center gap-2 transition-all cursor-pointer bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50/80 shadow-2xs">
          <i data-lucide="play" class="h-3 w-3 text-emerald-600 fill-emerald-600"></i>
          <span id="live-toggle-text">Live Sync</span>
          <span class="text-[10px] font-mono px-1.5 py-0.2 rounded-md bg-zinc-100 text-zinc-500 border border-zinc-200/60">3s</span>
        </button>

        <button onclick="fetchData(true)" class="p-2 rounded-xl text-zinc-500 border border-zinc-200 bg-white hover:text-zinc-900 hover:bg-zinc-50 transition-all cursor-pointer shadow-2xs" title="Refresh Telemetry">
          <i id="refresh-icon" data-lucide="rotate-cw" class="h-3.5 w-3.5"></i>
        </button>

        <button id="retry-all-btn" onclick="retryAllFailed()" class="hidden px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 transition-colors cursor-pointer shadow-2xs flex items-center gap-1.5">
          <i data-lucide="rotate-ccw" class="h-3.5 w-3.5"></i>
          <span>Retry All Failed</span>
        </button>
      </div>
    </div>
  </header>

  <main class="flex-1 max-w-7xl mx-auto w-full px-6 py-6 space-y-6">

    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
      <div onclick="selectTab('active')" class="bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] hover:border-zinc-300 hover:shadow-2xs cursor-pointer transition-all stat-card group" id="card-active">
        <div class="flex items-center justify-between mb-3">
          <span class="text-xs font-semibold tracking-[-0.01em] text-blue-700">Active</span>
          <div class="h-8 w-8 rounded-xl bg-blue-50/80 text-blue-600 border border-blue-100/90 flex items-center justify-center transition-transform group-hover:scale-105 shadow-2xs">
            <i data-lucide="activity" class="h-4 w-4"></i>
          </div>
        </div>
        <div class="text-3xl font-semibold tracking-tight text-[#0d0d0d] tabular-nums" id="count-active">0</div>
        <p class="text-[11px] text-zinc-400 mt-1 truncate">In SMTP socket</p>
      </div>

      <div onclick="selectTab('delayed')" class="bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] hover:border-zinc-300 hover:shadow-2xs cursor-pointer transition-all stat-card group" id="card-delayed">
        <div class="flex items-center justify-between mb-3">
          <span class="text-xs font-semibold tracking-[-0.01em] text-amber-700">Delayed</span>
          <div class="h-8 w-8 rounded-xl bg-amber-50/80 text-amber-600 border border-amber-100/90 flex items-center justify-center transition-transform group-hover:scale-105 shadow-2xs">
            <i data-lucide="timer" class="h-4 w-4"></i>
          </div>
        </div>
        <div class="text-3xl font-semibold tracking-tight text-[#0d0d0d] tabular-nums" id="count-delayed">0</div>
        <p class="text-[11px] text-zinc-400 mt-1 truncate">Scheduled release</p>
      </div>

      <div onclick="selectTab('waiting')" class="bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] hover:border-zinc-300 hover:shadow-2xs cursor-pointer transition-all stat-card group" id="card-waiting">
        <div class="flex items-center justify-between mb-3">
          <span class="text-xs font-semibold tracking-[-0.01em] text-zinc-700">Waiting</span>
          <div class="h-8 w-8 rounded-xl bg-zinc-100 text-zinc-600 border border-zinc-200/90 flex items-center justify-center transition-transform group-hover:scale-105 shadow-2xs">
            <i data-lucide="inbox" class="h-4 w-4"></i>
          </div>
        </div>
        <div class="text-3xl font-semibold tracking-tight text-[#0d0d0d] tabular-nums" id="count-waiting">0</div>
        <p class="text-[11px] text-zinc-400 mt-1 truncate">Ready in queue</p>
      </div>

      <div onclick="selectTab('completed')" class="bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] hover:border-zinc-300 hover:shadow-2xs cursor-pointer transition-all stat-card group" id="card-completed">
        <div class="flex items-center justify-between mb-3">
          <span class="text-xs font-semibold tracking-[-0.01em] text-emerald-700">Completed</span>
          <div class="h-8 w-8 rounded-xl bg-emerald-50/80 text-emerald-600 border border-emerald-100/90 flex items-center justify-center transition-transform group-hover:scale-105 shadow-2xs">
            <i data-lucide="check-circle-2" class="h-4 w-4"></i>
          </div>
        </div>
        <div class="text-3xl font-semibold tracking-tight text-[#0d0d0d] tabular-nums" id="count-completed">0</div>
        <p class="text-[11px] text-zinc-400 mt-1 truncate">Delivered to SMTP</p>
      </div>

      <div onclick="selectTab('failed')" class="bg-white rounded-2xl border border-zinc-200/80 p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)] hover:border-zinc-300 hover:shadow-2xs cursor-pointer transition-all stat-card group" id="card-failed">
        <div class="flex items-center justify-between mb-3">
          <span class="text-xs font-semibold tracking-[-0.01em] text-rose-700">Failed</span>
          <div class="h-8 w-8 rounded-xl bg-rose-50/80 text-rose-600 border border-rose-100/90 flex items-center justify-center transition-transform group-hover:scale-105 shadow-2xs">
            <i data-lucide="alert-circle" class="h-4 w-4"></i>
          </div>
        </div>
        <div class="text-3xl font-semibold tracking-tight text-[#0d0d0d] tabular-nums" id="count-failed">0</div>
        <p class="text-[11px] text-zinc-400 mt-1 truncate">Interrupted / Errored</p>
      </div>
    </div>

    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
      <div class="bg-zinc-200/60 p-1 rounded-xl flex items-center gap-1 text-xs font-medium select-none overflow-x-auto">
        <button onclick="selectTab('all')" id="tab-all" class="tab-btn px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 bg-white text-zinc-900 shadow-2xs font-semibold">
          <i data-lucide="layers" class="h-3.5 w-3.5 text-zinc-500"></i>
          <span>All Jobs</span>
          <span id="badge-all" class="text-[11px] px-1.5 py-0.2 rounded-md font-medium tabular-nums bg-zinc-100 text-zinc-700 border border-zinc-200/60">0</span>
        </button>
        <button onclick="selectTab('active')" id="tab-active" class="tab-btn px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 text-zinc-600 hover:text-zinc-900">
          <i data-lucide="activity" class="h-3 w-3 text-blue-500"></i>
          <span>Active</span>
          <span id="badge-active" class="text-[11px] px-1.5 py-0.2 rounded-md font-medium tabular-nums bg-zinc-300/60 text-zinc-700">0</span>
        </button>
        <button onclick="selectTab('delayed')" id="tab-delayed" class="tab-btn px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 text-zinc-600 hover:text-zinc-900">
          <i data-lucide="timer" class="h-3 w-3 text-amber-500"></i>
          <span>Delayed</span>
          <span id="badge-delayed" class="text-[11px] px-1.5 py-0.2 rounded-md font-medium tabular-nums bg-zinc-300/60 text-zinc-700">0</span>
        </button>
        <button onclick="selectTab('waiting')" id="tab-waiting" class="tab-btn px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 text-zinc-600 hover:text-zinc-900">
          <i data-lucide="inbox" class="h-3 w-3 text-zinc-400"></i>
          <span>Waiting</span>
          <span id="badge-waiting" class="text-[11px] px-1.5 py-0.2 rounded-md font-medium tabular-nums bg-zinc-300/60 text-zinc-700">0</span>
        </button>
        <button onclick="selectTab('completed')" id="tab-completed" class="tab-btn px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 text-zinc-600 hover:text-zinc-900">
          <i data-lucide="check-circle-2" class="h-3 w-3 text-emerald-500"></i>
          <span>Completed</span>
          <span id="badge-completed" class="text-[11px] px-1.5 py-0.2 rounded-md font-medium tabular-nums bg-zinc-300/60 text-zinc-700">0</span>
        </button>
        <button onclick="selectTab('failed')" id="tab-failed" class="tab-btn px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 text-zinc-600 hover:text-zinc-900">
          <i data-lucide="alert-circle" class="h-3 w-3 text-rose-500"></i>
          <span>Failed</span>
          <span id="badge-failed" class="text-[11px] px-1.5 py-0.2 rounded-md font-medium tabular-nums bg-zinc-300/60 text-zinc-700">0</span>
        </button>
      </div>

      <div class="relative w-full sm:w-72">
        <i data-lucide="search" class="h-3.5 w-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"></i>
        <input type="text" id="search-input" oninput="handleSearch(this.value)" placeholder="Search recipient or subject..." class="w-full bg-white border border-zinc-200/90 rounded-xl pl-9 pr-4 py-1.5 text-xs text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all shadow-2xs">
      </div>
    </div>

    <div class="bg-white rounded-xl border border-zinc-200/80 shadow-xs overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs">
          <thead class="bg-[#fafafa] border-b border-zinc-200/80 text-zinc-500 font-medium select-none">
            <tr>
              <th class="py-3 px-4 font-medium">Job ID</th>
              <th class="py-3 px-4 font-medium">State</th>
              <th class="py-3 px-4 font-medium">Recipient & Subject</th>
              <th class="py-3 px-4 font-medium">Timing</th>
              <th class="py-3 px-4 font-medium">Attempts</th>
              <th class="py-3 px-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody id="jobs-table-body" class="divide-y divide-zinc-100 text-zinc-700">
            <tr>
              <td colspan="6" class="py-12 text-center text-zinc-400">Loading queue jobs...</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="px-5 py-3 border-t border-zinc-100 flex items-center justify-between text-xs bg-white" id="pagination-container">
        <span class="text-zinc-500 font-mono text-[11px]" id="pagination-info">Showing jobs</span>
        <div class="flex items-center gap-2">
          <button id="prev-btn" onclick="changePage(-1)" class="px-2.5 py-1 text-xs border border-zinc-200/90 rounded-lg hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 text-zinc-600 shadow-2xs font-medium cursor-pointer transition-colors">
            <i data-lucide="chevron-left" class="h-3.5 w-3.5"></i>
            <span>Previous</span>
          </button>
          <span id="page-indicator" class="text-zinc-600 font-mono text-xs px-2">1 / 1</span>
          <button id="next-btn" onclick="changePage(1)" class="px-2.5 py-1 text-xs border border-zinc-200/90 rounded-lg hover:bg-zinc-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 text-zinc-600 shadow-2xs font-medium cursor-pointer transition-colors">
            <span>Next</span>
            <i data-lucide="chevron-right" class="h-3.5 w-3.5"></i>
          </button>
        </div>
      </div>
    </div>
  </main>

  <div id="inspector-modal" class="hidden fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
    <div class="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-lg w-full p-6 space-y-4 max-h-[85vh] overflow-y-auto" onclick="event.stopPropagation()">
      <div class="flex items-center justify-between pb-3 border-b border-zinc-100">
        <div>
          <h3 class="font-semibold text-sm text-[#0d0d0d] tracking-tight">Job Inspector</h3>
          <p class="text-[11px] text-zinc-400">BullMQ live memory payload snapshot</p>
        </div>
        <button onclick="closeInspector()" class="p-1.5 rounded-lg hover:bg-zinc-100 text-zinc-400 hover:text-zinc-700 transition-colors cursor-pointer" title="Close">
          <i data-lucide="x" class="h-4 w-4"></i>
        </button>
      </div>

      <div class="space-y-3 text-xs" id="inspector-content">
      </div>

      <div class="pt-2 flex items-center justify-end gap-2" id="inspector-actions">
        <button onclick="closeInspector()" class="px-3 py-1.5 rounded-xl border border-zinc-200 text-zinc-700 hover:bg-zinc-50 text-xs font-medium cursor-pointer">Close</button>
      </div>
    </div>
  </div>

  <script>
    let activeTab = 'all';
    let currentPage = 1;
    let isLive = true;
    let pollInterval = null;
    let searchQuery = '';
    let currentJobs = [];
    let statsData = null;

    function initIcons() {
      if (window.lucide) {
        lucide.createIcons({
          attrs: {
            'stroke-width': 1.75
          }
        });
      }
    }

    function showToast(message, type = 'success') {
      const container = document.getElementById('toast-container');
      const toast = document.createElement('div');
      toast.className = 'pointer-events-auto px-4 py-2.5 rounded-xl shadow-lg border text-xs font-medium flex items-center gap-2 transform transition-all duration-200 translate-y-2 opacity-0 ' + 
        (type === 'error' ? 'bg-rose-50 text-rose-800 border-rose-200' : 'bg-zinc-900 text-white border-zinc-800');
      toast.textContent = message;
      container.appendChild(toast);
      setTimeout(() => {
        toast.classList.remove('translate-y-2', 'opacity-0');
      }, 10);
      setTimeout(() => {
        toast.classList.add('opacity-0', 'translate-y-2');
        setTimeout(() => toast.remove(), 200);
      }, 2500);
    }

    function toggleLiveSync() {
      isLive = !isLive;
      const btn = document.getElementById('live-toggle-btn');
      if (isLive) {
        btn.className = 'px-3 py-1.5 rounded-xl text-xs font-medium border flex items-center gap-2 transition-all cursor-pointer bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50/80 shadow-2xs';
        btn.innerHTML = '<i data-lucide="play" class="h-3 w-3 text-emerald-600 fill-emerald-600"></i><span id="live-toggle-text">Live Sync</span><span class="text-[10px] font-mono px-1.5 py-0.2 rounded-md bg-zinc-100 text-zinc-500 border border-zinc-200/60">3s</span>';
        startPolling();
        showToast('Live sync enabled (3s)');
      } else {
        btn.className = 'px-3 py-1.5 rounded-xl text-xs font-medium border flex items-center gap-2 transition-all cursor-pointer bg-zinc-50 text-zinc-500 border-zinc-200 hover:bg-zinc-100/80 shadow-2xs';
        btn.innerHTML = '<i data-lucide="pause" class="h-3 w-3 text-zinc-500 fill-zinc-500"></i><span id="live-toggle-text">Paused</span>';
        clearInterval(pollInterval);
        showToast('Live sync paused', 'info');
      }
      initIcons();
    }

    function selectTab(tab) {
      activeTab = tab;
      currentPage = 1;
      document.querySelectorAll('.tab-btn').forEach(b => {
        b.classList.remove('bg-white', 'text-zinc-900', 'shadow-2xs', 'font-semibold');
        b.classList.add('text-zinc-600');
      });
      const activeBtn = document.getElementById('tab-' + tab);
      if (activeBtn) {
        activeBtn.classList.remove('text-zinc-600');
        activeBtn.classList.add('bg-white', 'text-zinc-900', 'shadow-2xs', 'font-semibold');
      }
      document.querySelectorAll('.stat-card').forEach(c => {
        c.classList.remove('border-zinc-900', 'ring-1', 'ring-zinc-900', 'shadow-xs');
        c.classList.add('border-zinc-200/80');
      });
      const activeCard = document.getElementById('card-' + tab);
      if (activeCard && tab !== 'all') {
        activeCard.classList.remove('border-zinc-200/80');
        activeCard.classList.add('border-zinc-900', 'ring-1', 'ring-zinc-900', 'shadow-xs');
      }
      fetchJobs();
    }

    function handleSearch(val) {
      searchQuery = val.trim().toLowerCase();
      renderTable();
    }

    function changePage(delta) {
      currentPage = Math.max(1, currentPage + delta);
      fetchJobs();
    }

    async function retryJob(id, event) {
      if (event) event.stopPropagation();
      try {
        const res = await fetch('/api/queue/retry/' + encodeURIComponent(id), { method: 'POST' });
        const data = await res.json();
        if (res.ok) {
          showToast('Job ' + id + ' queued for retry');
          fetchData();
        } else {
          showToast(data.error || 'Failed to retry job', 'error');
        }
      } catch (e) {
        showToast('Network error retrying job', 'error');
      }
    }

    async function retryAllFailed() {
      try {
        const res = await fetch('/api/queue/retry-all', { method: 'POST' });
        const data = await res.json();
        if (res.ok) {
          showToast('Re-queued ' + data.retriedCount + ' failed jobs');
          fetchData();
        } else {
          showToast(data.error || 'Failed to retry jobs', 'error');
        }
      } catch (e) {
        showToast('Network error', 'error');
      }
    }

    function copyId(id, event) {
      if (event) event.stopPropagation();
      navigator.clipboard.writeText(id);
      showToast('Copied Job ID: ' + id);
    }

    function formatDelay(delayMs, timestamp) {
      if (!delayMs || delayMs <= 0) return 'Immediate';
      const target = timestamp + delayMs;
      const diff = target - Date.now();
      if (diff <= 0) return 'Due now';
      const sec = Math.ceil(diff / 1000);
      if (sec < 60) return 'in ' + sec + 's';
      const min = Math.ceil(sec / 60);
      return 'in ' + min + 'm';
    }

    function formatTime(ts) {
      if (!ts) return '-';
      return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }

    function getStateBadge(state) {
      switch (state) {
        case 'active':
          return '<span class="text-xs font-medium text-blue-600">Active</span>';
        case 'delayed':
          return '<span class="text-xs font-medium text-amber-600">Delayed</span>';
        case 'waiting':
          return '<span class="text-xs font-medium text-zinc-500">Waiting</span>';
        case 'completed':
          return '<span class="text-xs font-medium text-emerald-600">Completed</span>';
        case 'failed':
          return '<span class="text-xs font-medium text-rose-600">Failed</span>';
        default:
          return '<span class="text-xs font-medium text-zinc-600">' + state + '</span>';
      }
    }

    async function fetchStats() {
      try {
        const res = await fetch('/api/queue/stats');
        if (!res.ok) return;
        const data = await res.json();
        statsData = data;
        const counts = data.counts || {};

        document.getElementById('count-active').innerText = counts.active || 0;
        document.getElementById('count-delayed').innerText = counts.delayed || 0;
        document.getElementById('count-waiting').innerText = counts.waiting || 0;
        document.getElementById('count-completed').innerText = counts.completed || 0;
        document.getElementById('count-failed').innerText = counts.failed || 0;

        document.getElementById('badge-all').innerText = counts.total || 0;
        document.getElementById('badge-active').innerText = counts.active || 0;
        document.getElementById('badge-delayed').innerText = counts.delayed || 0;
        document.getElementById('badge-waiting').innerText = counts.waiting || 0;
        document.getElementById('badge-completed').innerText = counts.completed || 0;
        document.getElementById('badge-failed').innerText = counts.failed || 0;

        const retryAllBtn = document.getElementById('retry-all-btn');
        if (counts.failed > 0) {
          retryAllBtn.classList.remove('hidden');
          retryAllBtn.innerText = 'Retry All Failed (' + counts.failed + ')';
        } else {
          retryAllBtn.classList.add('hidden');
        }
      } catch (err) {
        console.warn('Failed to fetch stats', err);
      }
    }

    async function fetchJobs() {
      try {
        const res = await fetch('/api/queue/jobs?status=' + activeTab + '&page=' + currentPage + '&limit=20');
        if (!res.ok) return;
        const data = await res.json();
        currentJobs = data.jobs || [];

        const pagination = data.pagination || { page: 1, totalPages: 1, total: 0 };
        document.getElementById('pagination-info').innerText = 'Total ' + pagination.total + ' jobs';
        document.getElementById('page-indicator').innerText = pagination.page + ' / ' + pagination.totalPages;
        document.getElementById('prev-btn').disabled = pagination.page <= 1;
        document.getElementById('next-btn').disabled = pagination.page >= pagination.totalPages;

        renderTable();
      } catch (err) {
        console.warn('Failed to fetch jobs', err);
      }
    }

    function renderTable() {
      const tbody = document.getElementById('jobs-table-body');
      let jobs = currentJobs;

      if (searchQuery) {
        jobs = jobs.filter(j => 
          (j.id && j.id.toLowerCase().includes(searchQuery)) ||
          (j.recipient && j.recipient.toLowerCase().includes(searchQuery)) ||
          (j.subject && j.subject.toLowerCase().includes(searchQuery))
        );
      }

      if (!jobs || jobs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="py-14 text-center text-zinc-400">' +
          '<div class="flex flex-col items-center justify-center gap-3">' +
            '<div class="h-12 w-12 rounded-2xl bg-zinc-100 border border-zinc-200/80 flex items-center justify-center text-zinc-400 shadow-2xs">' +
              '<i data-lucide="inbox" class="h-6 w-6"></i>' +
            '</div>' +
            '<div class="text-center">' +
              '<p class="text-sm font-semibold text-zinc-800">No jobs in ' + activeTab + ' queue</p>' +
              '<p class="text-xs text-zinc-400 mt-0.5">Schedule a campaign from Mail Dispatch to stream jobs here.</p>' +
            '</div>' +
          '</div>' +
        '</td></tr>';
        initIcons();
        return;
      }

      let html = '';
      jobs.forEach(job => {
        if (!/^email:em_[0-9a-f]+$/.test(job.id)) return;
        const isDelayed = job.state === 'delayed';
        const timingText = isDelayed 
          ? '<span class="text-amber-700 font-medium">' + formatDelay(job.delay, job.timestamp) + '</span>'
          : job.finishedOn ? 'Finished ' + formatTime(job.finishedOn)
          : job.processedOn ? '<span class="text-blue-600">Started ' + formatTime(job.processedOn) + '</span>'
          : 'Queued ' + formatTime(job.timestamp);

        html += '<tr onclick="openInspector(\\'' + job.id + '\\')" class="hover:bg-zinc-50/80 transition-colors cursor-pointer group">' +
          '<td class="py-3 px-4 mono text-xs text-zinc-800">' +
            '<div class="flex items-center gap-1.5">' +
              '<span class="font-medium text-xs">' + job.id + '</span>' +
              '<button type="button" onclick="copyId(\\'' + job.id + '\\', event)" class="opacity-0 group-hover:opacity-100 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100/90 rounded p-1 transition-all" title="Copy Job ID">' +
                '<i data-lucide="copy" class="h-3 w-3"></i>' +
              '</button>' +
            '</div>' +
          '</td>' +
          '<td class="py-3 px-4">' + getStateBadge(job.state) + '</td>' +
          '<td class="py-3 px-4 max-w-xs">' +
            '<p class="font-medium text-[13px] text-[#0d0d0d] truncate">' + escapeText(job.recipient || '-') + '</p>' +
            '<p class="text-xs text-zinc-500 truncate mt-0.5">' + escapeText(job.subject || '-') + '</p>' +
          '</td>' +
          '<td class="py-3 px-4 text-zinc-600 text-xs">' + timingText + '</td>' +
          '<td class="py-3 px-4 tabular-nums font-medium text-xs">' +
            '<span class="' + (job.attemptsMade > 1 ? 'text-amber-600 font-semibold' : 'text-zinc-600') + '">' + job.attemptsMade + '</span>' +
            '<span class="text-zinc-400 font-normal"> / 3</span>' +
          '</td>' +
          '<td class="py-3 px-4 text-right">' +
            '<div class="flex items-center justify-end gap-1.5">' +
              (job.state === 'failed' ? '<button type="button" onclick="retryJob(\\'' + job.id + '\\', event)" class="px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors shadow-2xs">Retry</button>' : '') +
              '<button type="button" onclick="openInspector(\\'' + job.id + '\\', event)" class="inline-flex items-center justify-center h-7 w-7 rounded-lg border border-transparent hover:border-zinc-200 hover:bg-zinc-100/80 text-zinc-400 hover:text-zinc-700 transition-all shadow-2xs">' +
                '<i data-lucide="chevron-right" class="h-3.5 w-3.5"></i>' +
              '</button>' +
            '</div>' +
          '</td>' +
        '</tr>';
      });

      tbody.innerHTML = html;
      initIcons();
    }

    function escapeText(value) {
      return String(value).replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      })[ch]);
    }

    function openInspector(id, event) {
      if (event) event.stopPropagation();
      const job = currentJobs.find(j => j.id === id);
      if (!job || !/^email:em_[0-9a-f]+$/.test(job.id)) return;

      const modal = document.getElementById('inspector-modal');
      const content = document.getElementById('inspector-content');
      const actions = document.getElementById('inspector-actions');

      let errorHtml = '';
      if (job.failedReason) {
        errorHtml = '<div><span class="text-rose-600 font-semibold block text-[11px] mb-0.5">Failure Reason</span><p class="bg-rose-50 text-rose-800 p-2.5 rounded-xl border border-rose-200/80 mono text-[11px] break-all">' + escapeText(job.failedReason) + '</p></div>';
      }

      content.innerHTML = 
        '<div><span class="text-zinc-400 block text-[11px] mb-0.5">Job ID</span><p class="mono bg-zinc-50 p-2.5 rounded-xl border border-zinc-200/60 text-zinc-800 break-all select-all font-medium">' + job.id + '</p></div>' +
        '<div class="grid grid-cols-2 gap-3">' +
          '<div><span class="text-zinc-400 block text-[11px]">State</span><div class="mt-1">' + getStateBadge(job.state) + '</div></div>' +
          '<div><span class="text-zinc-400 block text-[11px]">Attempts Made</span><p class="font-semibold text-zinc-800 mt-1">' + job.attemptsMade + ' of 3</p></div>' +
        '</div>' +
        '<div><span class="text-zinc-400 block text-[11px] mb-0.5">Lead Recipient</span><p class="font-medium text-zinc-900 bg-zinc-50 p-2.5 rounded-xl border border-zinc-200/60">' + escapeText(job.recipient || '-') + '</p></div>' +
        '<div><span class="text-zinc-400 block text-[11px] mb-0.5">Subject Template</span><p class="text-zinc-700 bg-zinc-50 p-2.5 rounded-xl border border-zinc-200/60">' + escapeText(job.subject || '-') + '</p></div>' +
        errorHtml +
        '<div class="bg-zinc-50 p-3 rounded-xl border border-zinc-200/60 space-y-1 mono text-[11px] text-zinc-600">' +
          '<p>Created: ' + new Date(job.timestamp).toLocaleString() + '</p>' +
          (job.processedOn ? '<p>Processed: ' + new Date(job.processedOn).toLocaleString() + '</p>' : '') +
          (job.finishedOn ? '<p>Finished: ' + new Date(job.finishedOn).toLocaleString() + '</p>' : '') +
          (job.delay > 0 ? '<p class="text-amber-700 font-semibold">Scheduled Delay: ' + job.delay + 'ms (' + formatDelay(job.delay, job.timestamp) + ')</p>' : '') +
        '</div>';

      actions.innerHTML = 
        (job.state === 'failed' ? '<button onclick="retryJob(\\'' + job.id + '\\'); closeInspector();" class="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium cursor-pointer shadow-2xs">Retry Job</button>' : '') +
        '<button onclick="closeInspector()" class="px-3 py-1.5 rounded-xl border border-zinc-200 text-zinc-700 hover:bg-zinc-50 text-xs font-medium cursor-pointer">Close</button>';

      modal.classList.remove('hidden');
      initIcons();
    }

    function closeInspector() {
      document.getElementById('inspector-modal').classList.add('hidden');
    }

    async function fetchData(spin = false) {
      if (spin) {
        const icon = document.getElementById('refresh-icon');
        icon.classList.add('animate-spin');
        setTimeout(() => icon.classList.remove('animate-spin'), 600);
      }
      await Promise.all([fetchStats(), fetchJobs()]);
    }

    function startPolling() {
      clearInterval(pollInterval);
      pollInterval = setInterval(fetchData, 3000);
    }

    fetchData();
    startPolling();
    initIcons();
  </script>
</body>
</html>`;
}
