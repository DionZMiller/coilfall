/* Supabase client (auth + realtime). The anon key is public by design; row level security guards the data. */
(function () {
  const URL = 'https://kexcagnbhqytnmeempka.supabase.co';
  const KEY = 'sb_publishable_AXLhPhoXoNFfCz7h6z-UiQ_DbKuEGzu'; // public publishable key
  window.SB_RECOVERY = /type=recovery/.test(location.hash); // arrived from a password-reset email
  window.SB = { url: URL, client: null, ready: false };
  if (KEY && window.supabase) { SB.client = supabase.createClient(URL, KEY, { realtime: { params: { eventsPerSecond: 20 } } }); SB.ready = true; }
})();
