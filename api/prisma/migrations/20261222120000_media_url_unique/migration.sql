-- Enforce uniqueness of media asset URLs so imports and admin creates can
-- deduplicate reliably. The MediaAsset table was introduced in
-- 20261222000000_automotive_knowledge and contains no production data yet.

CREATE UNIQUE INDEX "MediaAsset_url_key" ON "MediaAsset"("url");
