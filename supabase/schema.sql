-- ============================================================
-- VINNO — Schema do Banco de Dados (Supabase / PostgreSQL)
-- Execute este SQL no Supabase: SQL Editor → New Query → Run
-- ============================================================

-- ── EXTENSÕES ──────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── PROFILES (dados públicos do usuário) ───────────────────
CREATE TABLE profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username    TEXT UNIQUE,
  display_name TEXT,
  bio         TEXT,
  avatar_url  TEXT,
  is_vip      BOOLEAN DEFAULT FALSE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Criar perfil automaticamente quando um usuário se cadastra
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, display_name)
  VALUES (NEW.id, SPLIT_PART(NEW.email, '@', 1));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ── TASTED_WINES (vinhos degustados) ───────────────────────
CREATE TABLE tasted_wines (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  name          TEXT NOT NULL,
  country       TEXT,
  region        TEXT,
  grape         TEXT,
  vintage       INTEGER,
  stars         INTEGER CHECK (stars BETWEEN 1 AND 5),
  note          TEXT,
  location      TEXT,
  price         NUMERIC(10,2),
  photo_url     TEXT,
  harmonization TEXT,
  ai_desc       TEXT,
  source        TEXT DEFAULT 'restaurant', -- 'cellar' ou 'restaurant'
  badges        TEXT[] DEFAULT '{}',
  tsheet        JSONB,  -- ficha de degustação completa
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ── CELLAR_WINES (adega) ────────────────────────────────────
CREATE TABLE cellar_wines (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  name          TEXT NOT NULL,
  country       TEXT,
  region        TEXT,
  grape         TEXT,
  vintage       INTEGER,
  qty           INTEGER DEFAULT 1 CHECK (qty >= 0),
  price         NUMERIC(10,2),
  store         TEXT,
  harmonization TEXT,
  ai_desc       TEXT,
  badges        TEXT[] DEFAULT '{}',
  price_history JSONB DEFAULT '[]',  -- histórico de preço
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ── POSTS (social — feed e vinhedo) ────────────────────────
CREATE TABLE posts (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  type        TEXT NOT NULL,       -- 'tasting', 'question', 'promo', 'suggest'
  vinhedo_type TEXT,               -- 'question', 'photo', 'comment'
  text        TEXT NOT NULL,
  photo_url   TEXT,
  wine_name   TEXT,
  wine_country TEXT,
  wine_stars  INTEGER,
  likes_count INTEGER DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ── LIKES ──────────────────────────────────────────────────
CREATE TABLE likes (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  post_id    UUID REFERENCES posts(id) ON DELETE CASCADE NOT NULL,
  user_id    UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(post_id, user_id)  -- um like por usuário por post
);

-- Atualizar likes_count automaticamente
CREATE OR REPLACE FUNCTION update_likes_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE posts SET likes_count = likes_count + 1 WHERE id = NEW.post_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE posts SET likes_count = likes_count - 1 WHERE id = OLD.post_id;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER on_like_change
  AFTER INSERT OR DELETE ON likes
  FOR EACH ROW EXECUTE FUNCTION update_likes_count();

-- ── COMMENTS ───────────────────────────────────────────────
CREATE TABLE comments (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  post_id    UUID REFERENCES posts(id) ON DELETE CASCADE NOT NULL,
  user_id    UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  text       TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── FOLLOWS ────────────────────────────────────────────────
CREATE TABLE follows (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  follower_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  following_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(follower_id, following_id)
);

-- ── ROW LEVEL SECURITY (RLS) ───────────────────────────────
-- Garante que cada usuário só acessa seus próprios dados

ALTER TABLE tasted_wines  ENABLE ROW LEVEL SECURITY;
ALTER TABLE cellar_wines  ENABLE ROW LEVEL SECURITY;
ALTER TABLE posts         ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments      ENABLE ROW LEVEL SECURITY;
ALTER TABLE likes         ENABLE ROW LEVEL SECURITY;
ALTER TABLE follows       ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles      ENABLE ROW LEVEL SECURITY;

-- Profiles: todos podem ler, só o dono edita
CREATE POLICY "profiles_select" ON profiles FOR SELECT USING (true);
CREATE POLICY "profiles_update" ON profiles FOR UPDATE USING (auth.uid() = id);

-- Vinhos: só o dono acessa
CREATE POLICY "tasted_select" ON tasted_wines FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "tasted_insert" ON tasted_wines FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "tasted_delete" ON tasted_wines FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "cellar_select" ON cellar_wines FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "cellar_insert" ON cellar_wines FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "cellar_update" ON cellar_wines FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "cellar_delete" ON cellar_wines FOR DELETE USING (auth.uid() = user_id);

-- Posts: todos leem, só o dono cria/deleta
CREATE POLICY "posts_select"  ON posts FOR SELECT USING (true);
CREATE POLICY "posts_insert"  ON posts FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "posts_delete"  ON posts FOR DELETE USING (auth.uid() = user_id);

-- Likes e comments: todos leem
CREATE POLICY "likes_select"    ON likes    FOR SELECT USING (true);
CREATE POLICY "likes_insert"    ON likes    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "likes_delete"    ON likes    FOR DELETE USING (auth.uid() = user_id);
CREATE POLICY "comments_select" ON comments FOR SELECT USING (true);
CREATE POLICY "comments_insert" ON comments FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Follows: todos leem
CREATE POLICY "follows_select" ON follows FOR SELECT USING (true);
CREATE POLICY "follows_insert" ON follows FOR INSERT WITH CHECK (auth.uid() = follower_id);
CREATE POLICY "follows_delete" ON follows FOR DELETE USING (auth.uid() = follower_id);

-- ── ÍNDICES (performance) ───────────────────────────────────
CREATE INDEX idx_tasted_user    ON tasted_wines(user_id, created_at DESC);
CREATE INDEX idx_cellar_user    ON cellar_wines(user_id);
CREATE INDEX idx_posts_created  ON posts(created_at DESC);
CREATE INDEX idx_comments_post  ON comments(post_id, created_at);
CREATE INDEX idx_likes_post     ON likes(post_id);
CREATE INDEX idx_follows_pair   ON follows(follower_id, following_id);

-- ── WAITLIST (lista de espera landing page) ─────────────────
CREATE TABLE waitlist (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email      TEXT UNIQUE NOT NULL,
  source     TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Só o service role pode ler a lista (backend)
ALTER TABLE waitlist ENABLE ROW LEVEL SECURITY;
CREATE POLICY "waitlist_insert" ON waitlist FOR INSERT WITH CHECK (true);
CREATE POLICY "waitlist_select" ON waitlist FOR SELECT USING (false); -- só via service key

-- ── STORAGE (bucket para fotos de vinhos) ───────────────────
-- Execute no Supabase: Storage → New bucket → "wine-photos" → Public
-- Depois adicione esta policy via SQL Editor:

-- INSERT INTO storage.buckets (id, name, public) VALUES ('wine-photos', 'wine-photos', true);

-- CREATE POLICY "wine_photos_upload" ON storage.objects
--   FOR INSERT WITH CHECK (bucket_id = 'wine-photos' AND auth.role() = 'authenticated');

-- CREATE POLICY "wine_photos_read" ON storage.objects
--   FOR SELECT USING (bucket_id = 'wine-photos');
