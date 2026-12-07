IF OBJECT_ID(N'[__EFMigrationsHistory]') IS NULL
BEGIN
    CREATE TABLE [__EFMigrationsHistory] (
        [MigrationId] nvarchar(150) NOT NULL,
        [ProductVersion] nvarchar(32) NOT NULL,
        CONSTRAINT [PK___EFMigrationsHistory] PRIMARY KEY ([MigrationId])
    );
END;
GO

BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261207122001_InitialCreate'
)
BEGIN
    CREATE TABLE [Lookups] (
        [Id] bigint NOT NULL IDENTITY,
        [MajorCode] int NOT NULL,
        [MinorCode] int NOT NULL,
        [Name] nvarchar(100) NOT NULL,
        CONSTRAINT [PK_Lookups] PRIMARY KEY ([Id])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261207122001_InitialCreate'
)
BEGIN
    CREATE TABLE [Users] (
        [Id] bigint NOT NULL IDENTITY,
        [Username] nvarchar(100) COLLATE Latin1_General_100_CI_AS_SC NOT NULL,
        [Email] nvarchar(254) COLLATE Latin1_General_100_CI_AS_SC NOT NULL,
        [HashedPassword] nvarchar(512) NOT NULL,
        CONSTRAINT [PK_Users] PRIMARY KEY ([Id])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261207122001_InitialCreate'
)
BEGIN
    CREATE TABLE [Tasks] (
        [Id] bigint NOT NULL IDENTITY,
        [Title] nvarchar(200) COLLATE Latin1_General_100_CI_AS_SC NOT NULL,
        [Description] nvarchar(4000) NULL,
        [FromDate] datetime2 NOT NULL,
        [ToDate] datetime2 NOT NULL,
        [StatusId] bigint NOT NULL,
        [UserId] bigint NOT NULL,
        CONSTRAINT [PK_Tasks] PRIMARY KEY ([Id]),
        CONSTRAINT [CK_Tasks_DateRange] CHECK ([FromDate] <= [ToDate]),
        CONSTRAINT [FK_Tasks_Lookups_StatusId] FOREIGN KEY ([StatusId]) REFERENCES [Lookups] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_Tasks_Users_UserId] FOREIGN KEY ([UserId]) REFERENCES [Users] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261207122001_InitialCreate'
)
BEGIN
    IF EXISTS (SELECT * FROM [sys].[identity_columns] WHERE [name] IN (N'Id', N'MajorCode', N'MinorCode', N'Name') AND [object_id] = OBJECT_ID(N'[Lookups]'))
        SET IDENTITY_INSERT [Lookups] ON;
    EXEC(N'INSERT INTO [Lookups] ([Id], [MajorCode], [MinorCode], [Name])
    VALUES (CAST(1 AS bigint), 1, 0, N''Task Status''),
    (CAST(2 AS bigint), 1, 1, N''Initiated''),
    (CAST(3 AS bigint), 1, 2, N''In Progress''),
    (CAST(4 AS bigint), 1, 3, N''Completed''),
    (CAST(5 AS bigint), 1, 4, N''Cancelled'')');
    IF EXISTS (SELECT * FROM [sys].[identity_columns] WHERE [name] IN (N'Id', N'MajorCode', N'MinorCode', N'Name') AND [object_id] = OBJECT_ID(N'[Lookups]'))
        SET IDENTITY_INSERT [Lookups] OFF;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261207122001_InitialCreate'
)
BEGIN
    CREATE UNIQUE INDEX [IX_Lookups_MajorCode_MinorCode] ON [Lookups] ([MajorCode], [MinorCode]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261207122001_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Tasks_StatusId] ON [Tasks] ([StatusId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261207122001_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Tasks_UserId] ON [Tasks] ([UserId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261207122001_InitialCreate'
)
BEGIN
    CREATE UNIQUE INDEX [IX_Users_Email] ON [Users] ([Email]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261207122001_InitialCreate'
)
BEGIN
    CREATE UNIQUE INDEX [IX_Users_Username] ON [Users] ([Username]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261207122001_InitialCreate'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261207122001_InitialCreate', N'10.0.15');
END;

COMMIT;
GO

