-- =============================================================================================
-- BizApps Issues v1.4.x -> v1.5.0 -- Metadata_Sync (one per release): nothing to ship
-- =============================================================================================
-- metadata/ changed after v1.4.0 in two ways, and neither writes a row a host does not already have:
--   * metadata/ml-models: the IsCriticalEscalation model no longer carries ArtifactFileID, and
--     pull.excludeFields keeps a pull from writing it back. The key was removed, not nulled, so a
--     host that trained the model keeps its link; a push simply stops failing on
--     FK_MLModel_ArtifactFile on a database that lacks the trained file.
--   * metadata/.mj-sync.json directoryOrder: adds application-roles, record-processes and the ML
--     directories, so a manual `mj sync push` visits them in dependency order.
-- The ML model, its training pipeline, scoring binding and record process stay out of migrations
-- for the reason V202610231900 (v1.4.x Metadata_Sync) gives: the model references an MJ: Files
-- row that exists only on the database it was trained on. So this release seeds nothing, and this
-- file records that the metadata change was checked rather than missed.
-- =============================================================================================

DO $$ BEGIN RAISE NOTICE 'BizApps Issues v1.5.0 Metadata_Sync: no metadata rows to ship.'; END $$;
