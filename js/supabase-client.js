/* ==========================================================
   js/supabase-client.js — Supabase client & helpers
   ========================================================== */

// Init Supabase client (membutuhkan CDN supabase-js di HTML)
const _sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/* ---------- Auth ---------- */
const Auth = {
  getSession:    ()              => _sb.auth.getSession(),
  signIn:        (email, pass)   => _sb.auth.signInWithPassword({ email, password: pass }),
  signOut:       ()              => _sb.auth.signOut(),
  onStateChange: (cb)            => _sb.auth.onAuthStateChange(cb),
};

/* ---------- Tournament Settings ---------- */
const Settings = {
  async get() {
    const { data } = await _sb.from('tournament_settings').select('*').single();
    return data;
  },
  async update(payload) {
    return _sb.from('tournament_settings').update(payload).eq('id', 1);
  },
  async uploadLogo(file) {
    const ext  = file.name.split('.').pop();
    const path = `logo/logo-${Date.now()}.${ext}`;
    const { data, error } = await _sb.storage.from(STORAGE_BUCKET).upload(path, file, { upsert: true });
    if (error) throw error;
    const { data: urlData } = _sb.storage.from(STORAGE_BUCKET).getPublicUrl(data.path);
    return urlData.publicUrl;
  },
};

/* ---------- Pools ---------- */
const Pools = {
  async getAll() {
    const { data } = await _sb.from('pools').select('*').order('name');
    return data || [];
  },
};

/* ---------- Teams ---------- */
const Teams = {
  async getAll() {
    const { data } = await _sb.from('teams').select('*, pool:pools(name)').order('id');
    return data || [];
  },
  async getByPool(poolId) {
    const { data } = await _sb.from('teams').select('*').eq('pool_id', poolId).order('name');
    return data || [];
  },
  async update(id, name) {
    return _sb.from('teams').update({ name }).eq('id', id);
  },
};

/* ---------- Pool Matches ---------- */
const PoolMatches = {
  async getAll() {
    const { data } = await _sb.from('pool_matches')
      .select('*, pool:pools(name), team1:teams!team1_id(id,name), team2:teams!team2_id(id,name)')
      .order('id');
    return data || [];
  },
  async getByPool(poolId) {
    const { data } = await _sb.from('pool_matches')
      .select('*, team1:teams!team1_id(id,name), team2:teams!team2_id(id,name)')
      .eq('pool_id', poolId)
      .order('id');
    return data || [];
  },
  async updateScore(id, score1, score2) {
    return _sb.from('pool_matches').update({
      score1: parseInt(score1),
      score2: parseInt(score2),
      status: 'finished',
    }).eq('id', id);
  },
  async setStatus(id, status) {
    return _sb.from('pool_matches').update({ status }).eq('id', id);
  },
};

/* ---------- Standings Calculator ---------- */
function calculateStandings(teams, matches) {
  const map = {};
  teams.forEach(t => {
    map[t.id] = { team: t, P: 0, W: 0, D: 0, L: 0, GF: 0, GA: 0, GD: 0, Pts: 0 };
  });

  matches.filter(m => m.status === 'finished').forEach(m => {
    const h = map[m.team1_id] || map[m.team1?.id];
    const a = map[m.team2_id] || map[m.team2?.id];
    if (!h || !a) return;

    const s1 = parseInt(m.score1 ?? 0);
    const s2 = parseInt(m.score2 ?? 0);

    h.P++; h.GF += s1; h.GA += s2;
    a.P++; a.GF += s2; a.GA += s1;

    if (s1 > s2)      { h.W++; h.Pts += 3; a.L++; }
    else if (s2 > s1) { a.W++; a.Pts += 3; h.L++; }
    else              { h.D++; h.Pts++;     a.D++; a.Pts++; }

    h.GD = h.GF - h.GA;
    a.GD = a.GF - a.GA;
  });

  return Object.values(map).sort((a, b) => {
    if (b.Pts !== a.Pts) return b.Pts - a.Pts;
    if (b.GD  !== a.GD)  return b.GD  - a.GD;
    if (b.GF  !== a.GF)  return b.GF  - a.GF;
    return a.team.name.localeCompare(b.team.name);
  });
}

/* ---------- Bracket Matches ---------- */
const BracketMatches = {
  async getAll() {
    const { data } = await _sb.from('bracket_matches')
      .select('*, team1:teams!team1_id(id,name), team2:teams!team2_id(id,name), winner:teams!winner_id(id,name), loser:teams!loser_id(id,name)')
      .order('position');
    return data || [];
  },
  async getByRound(round) {
    const { data } = await _sb.from('bracket_matches')
      .select('*, team1:teams!team1_id(id,name), team2:teams!team2_id(id,name), winner:teams!winner_id(id,name)')
      .eq('round', round)
      .order('position');
    return data || [];
  },
  async getById(id) {
    const { data } = await _sb.from('bracket_matches')
      .select('*, team1:teams!team1_id(id,name), team2:teams!team2_id(id,name)')
      .eq('id', id)
      .single();
    return data;
  },
  /**
   * Simpan skor + auto-advance pemenang ke bracket berikutnya
   */
  async saveScore(matchId, score1, score2) {
    // 1. Ambil data match (perlu next_match_id, next_slot, loser info)
    const { data: match, error: fetchErr } = await _sb.from('bracket_matches')
      .select('*')
      .eq('id', matchId)
      .single();
    if (fetchErr) throw fetchErr;

    const s1 = parseInt(score1);
    const s2 = parseInt(score2);

    // 2. Tentukan pemenang & yang kalah
    let winnerId = null;
    let loserId  = null;
    if (s1 > s2) {
      winnerId = match.team1_id;
      loserId  = match.team2_id;
    } else if (s2 > s1) {
      winnerId = match.team2_id;
      loserId  = match.team1_id;
    }
    // Catatan: seri tidak diperbolehkan di babak gugur
    // Jika seri, admin harus input ulang (adu penalti)

    // 3. Update match saat ini
    const { error: updateErr } = await _sb.from('bracket_matches').update({
      score1: s1,
      score2: s2,
      winner_id: winnerId,
      loser_id:  loserId,
      status: 'finished',
    }).eq('id', matchId);
    if (updateErr) throw updateErr;

    // 4. Auto-advance pemenang ke match berikutnya
    if (match.next_match_id && winnerId) {
      const slot = match.next_slot === 'home' ? 'team1_id' : 'team2_id';
      await _sb.from('bracket_matches').update({ [slot]: winnerId }).eq('id', match.next_match_id);
    }

    // 5. Auto-advance yang kalah ke perebutan juara 3 (khusus SF)
    if (match.loser_next_match_id && loserId) {
      const lSlot = match.loser_next_slot === 'home' ? 'team1_id' : 'team2_id';
      await _sb.from('bracket_matches').update({ [lSlot]: loserId }).eq('id', match.loser_next_match_id);
    }

    return { winnerId, loserId };
  },
};

/* ---------- Tournament History ---------- */
const History = {
  async getAll() {
    const { data } = await _sb.from('tournament_history')
      .select('*, photos:gallery_photos(*)')
      .order('year', { ascending: false });
    return data || [];
  },
  async create(payload) {
    const { data, error } = await _sb.from('tournament_history').insert(payload).select().single();
    if (error) throw error;
    return data;
  },
  async update(id, payload) {
    return _sb.from('tournament_history').update(payload).eq('id', id);
  },
  async delete(id) {
    return _sb.from('tournament_history').delete().eq('id', id);
  },
  async uploadPhoto(file, folder = 'history') {
    const ext  = file.name.split('.').pop();
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { data, error } = await _sb.storage.from(STORAGE_BUCKET).upload(path, file);
    if (error) throw error;
    const { data: urlData } = _sb.storage.from(STORAGE_BUCKET).getPublicUrl(data.path);
    return urlData.publicUrl;
  },
};

/* ---------- Gallery Photos ---------- */
const GalleryPhotos = {
  async addPhoto(historyId, photoUrl, caption = '') {
    return _sb.from('gallery_photos').insert({ history_id: historyId, photo_url: photoUrl, caption });
  },
  async delete(id) {
    return _sb.from('gallery_photos').delete().eq('id', id);
  },
};

/* ---------- Realtime Subscriptions ---------- */
const Realtime = {
  /**
   * Subscribe perubahan pada tabel
   * @param {string} table  - nama tabel
   * @param {function} cb   - callback(payload)
   * @returns channel
   */
  subscribe(table, cb) {
    const channel = _sb.channel(`realtime-${table}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, cb)
      .subscribe();
    return channel;
  },
  unsubscribe(channel) {
    _sb.removeChannel(channel);
  },
};
