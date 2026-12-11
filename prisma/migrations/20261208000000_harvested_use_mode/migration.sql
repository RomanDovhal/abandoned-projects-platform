-- Projects found on GitHub only offer use under their licence: their authors never
-- declared they look for a co-author or want to hand the project over.
UPDATE "Project" SET "mode" = 'USE' WHERE "source" = 'GITHUB' AND "mode" <> 'USE';
