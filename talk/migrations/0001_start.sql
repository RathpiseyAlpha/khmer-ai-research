-- `who` is a random number that a browser makes for one article. It is not an address and not a name.
CREATE TABLE likes   (page TEXT NOT NULL, who TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (page, who)) WITHOUT ROWID;
CREATE TABLE readers (page TEXT NOT NULL, who TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (page, who)) WITHOUT ROWID;
CREATE TABLE comments (
  id INTEGER PRIMARY KEY, page TEXT NOT NULL, name TEXT NOT NULL, text TEXT NOT NULL, at TEXT NOT NULL,
  shown INTEGER NOT NULL DEFAULT 0 CHECK (shown IN (0, 1))
);
CREATE INDEX comments_page ON comments (page, shown, id);
CREATE INDEX comments_waiting ON comments (shown, id);

-- Ready-made totals: counting the rows on every visit would use up the free daily reads.
CREATE TABLE totals (page TEXT PRIMARY KEY, likes INTEGER NOT NULL DEFAULT 0, readers INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID;
CREATE TRIGGER like_in    AFTER INSERT ON likes   BEGIN INSERT INTO totals (page, likes) VALUES (new.page, 1) ON CONFLICT (page) DO UPDATE SET likes = likes + 1; END;
CREATE TRIGGER like_out   AFTER DELETE ON likes   BEGIN UPDATE totals SET likes = likes - 1 WHERE page = old.page; END;
CREATE TRIGGER reader_in  AFTER INSERT ON readers BEGIN INSERT INTO totals (page, readers) VALUES (new.page, 1) ON CONFLICT (page) DO UPDATE SET readers = readers + 1; END;
CREATE TRIGGER reader_out AFTER DELETE ON readers BEGIN UPDATE totals SET readers = readers - 1 WHERE page = old.page; END;
