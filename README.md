# Ammar Abusafieh

An Angular website and C# ASP.NET Core Web API for registering, signing in, and managing personal tasks. The Angular source uses TypeScript compiled to JavaScript, HTML templates, CSS, and Bootstrap. The API uses Entity Framework Core Code First and SQL Server.

The workspace opens with an **Overview** showing the signed-in user's workload, task status counts, and recent tasks. **My tasks** contains the filters, editor, and delete confirmation. The visual layers respond to pointer position, touch, and keyboard focus. They follow your system's reduced-motion preference.

## Run in Visual Studio 2026

1. Clone the repository or fully extract the downloaded ZIP. Keep the folder structure and open `Ammar Abusafieh.sln` from the project root.
2. Choose the **Ammar Abusafieh** launch profile. The included `.vsconfig` lists the required Visual Studio workload, .NET 10 runtime, and SQL Server Express LocalDB. Accept Visual Studio's prompt to install missing components, or import `.vsconfig` from Visual Studio Installer. [Microsoft's configuration guide](https://learn.microsoft.com/visualstudio/install/import-export-installation-configurations)
3. Press **F5**. The development profile applies the initial migration, seeds the lookup records, and opens the website at `http://localhost:5148`. The repository includes a prebuilt Angular client so this workflow needs no Node.js setup.
4. Choose **Create an account** on your first visit, then sign in with that email and password on later visits. Select **My tasks** to create, filter, update, or delete a task. Swagger is at `http://localhost:5148/swagger`.

The development profile generates its JWT signing key in memory. Sign in again after restarting the server. For deployment, set `Jwt__Key` to a random secret of at least 32 UTF-8 bytes, configure HTTPS and the database connection, and apply the EF migrations before starting the app.

## Run from the command line

With the .NET 10 SDK and SQL Server Express LocalDB installed on Windows, run this command from the repository root and open `http://localhost:5148`.

```powershell
dotnet run --project "TaskManagement.Api/Ammar Abusafieh.csproj" --launch-profile "Ammar Abusafieh"
```

On another machine, the first .NET build restores the NuGet packages. The solution also has a **port 5134** launch profile. If you use that profile with Angular's live-reload server, point `TaskManagement.Web/proxy.conf.json` at port 5134. To run the test suites on a different port, use `-BaseUrl` for the API script and set `TASK_MANAGEMENT_BASE_URL` for Playwright.

| If you see | Check |
| --- | --- |
| A .NET SDK or runtime error | Check `dotnet --list-sdks` for an SDK that can build .NET 10 projects and `dotnet --list-runtimes` for both `Microsoft.NETCore.App 10.x` and `Microsoft.AspNetCore.App 10.x`. Use Visual Studio Installer to add missing components. |
| A connection error referring to LocalDB | Install **SQL Server Express LocalDB** and run the app with the Development launch profile. Apply a custom connection string only when using a different SQL Server instance. |
| An address already in use | Stop the other app using port 5148, or switch to the included port 5134 profile. |
| A NuGet restore error | Check access to NuGet and rerun `dotnet restore "Ammar Abusafieh.sln"`. |

## Database and course workflow

The app uses `TaskManagementAssignment` on `(localdb)\MSSQLLocalDB` by default. To use your existing SQL Server or SQL Server Express instance, set `ConnectionStrings__TaskManagement` for the app. For example, use `Server=.\SQLEXPRESS;Database=TaskManagementAssignment;Integrated Security=True;TrustServerCertificate=True` for a local Express instance.

The source follows the course's Code First workflow. Models and relationships are declared in C# and configured in `Data/TaskManagementContext.cs`. The context seeds `Lookups` with `HasData`. The generated migration under `Migrations` creates the `Users`, `Lookups`, and `Tasks` tables, their keys and indexes, and the fixed lookup rows.

In Visual Studio, open **Tools → NuGet Package Manager → Package Manager Console**, set **Default project** to **Ammar Abusafieh**, then run the same migration commands used in the course:

```powershell
Update-Database -Context TaskManagementContext
# After a future change to the EF model:
# Add-Migration DescribeModelChange -Context TaskManagementContext
# Update-Database -Context TaskManagementContext
```

The initial migration is already included. To apply it directly through SSMS, connect to your SQL Server, create or select the target database in the database dropdown, and execute `Database/Initialize.sql`. This script was generated from the EF migration and records it in `__EFMigrationsHistory`.

In the first lecture, the course plan at 29:06–32:54 covers C#, ASP.NET Core, SQL Server, Entity Framework, authentication, and Angular talking to the API. Day 16 demonstrates Code First migrations. At about 35:14 in Day 17, the instructor uses `HasData` for lookup records. The client follows the later lessons with Angular components, reactive forms and data binding, Bootstrap, a paginated table, confirmation dialogs, HTTP services, routes, an authentication guard, and a bearer-token interceptor.

## Edit the Angular client

Use a Node.js release supported by Angular 22, for example Node.js 24.15 or later in the 24.x line. From `TaskManagement.Web`, run `npm ci`, then `npm run build`. The build updates `TaskManagement.Api/wwwroot`. To use Angular's live-reload server, run `npm start` while the API is running on port 5148 and open `http://localhost:4200`.

The UI artwork is stored at `TaskManagement.Web/src/workspace-still-life.jpg` and copied into the Angular build. The built-in ImageGen prompt was:

> Use case: stylized-concept. Asset type: background illustration for a professional personal task management web app, cropped in a portrait login panel and a landscape dashboard banner. Editorial 3D still life, monumental forest-green architectural arch, stacked ivory planning sheets with no text, small brass sphere, sage-green steps and a very soft morning light. Contemporary upscale stationery campaign, tactile matte plaster and paper, calm and elegant. Put the objects on the center-right; retain dark forest-green negative space along the left and deep shadows at bottom for HTML overlay. Full bleed, portrait 3:4 composition that also crops around the central object. No letters, numbers, logos, people, borders, or watermarks.

## API

| Method | Path | Result |
| --- | --- | --- |
| POST | `/api/auth/Signup` | Registers a unique username and email. Duplicate values return 409. |
| POST | `/api/auth/Login` | Accepts email and password and returns a JWT with UserId, Username, and Email. |
| GET | `/api/tasks/GetByCriteria` | Lists your tasks with optional `title` and `statusId` filters. Title matches a case-insensitive substring. |
| GET | `/api/tasks/GetById/{id}` | Reads one task. |
| POST | `/api/tasks/Add` | Creates a task for the signed-in user and returns 201 and its location. |
| PUT | `/api/tasks/Update` | Updates a task identified by `id` in the JSON body. |
| DELETE | `/api/tasks/Delete/{id}` | Deletes one task and returns 204. |

Task endpoints require a bearer token. Reading, updating, or deleting an existing task owned by a different user returns 400 as specified in the assignment. A missing task returns 404.

### Lookups

| Id (`statusId`) | MajorCode | MinorCode | Name |
| --- | --- | --- | --- |
| 1 | 1 | 0 | Task Status (category) |
| 2 | 1 | 1 | Initiated |
| 3 | 1 | 2 | In Progress |
| 4 | 1 | 3 | Completed |
| 5 | 1 | 4 | Cancelled |

Adding a task without `statusId` defaults to Initiated. An update without `statusId` keeps the current status. Supply both dates in ISO 8601 with a timezone offset. The API stores them in UTC and accepts equal start and due dates.

```json
{
  "title": "Prepare handoff notes",
  "description": "List the files for delivery",
  "fromDate": "2026-12-07T09:00:00+03:00",
  "toDate": "2026-12-08T15:00:00+03:00",
  "statusId": 2
}
```

## Verify the API

With the development profile running, run `pwsh -File ./Verification/Test-Api.ps1` from the solution folder. This checks authentication, validation, all four task states, filters, and ownership rules. To run the browser tests with Microsoft Edge, run `npm run test:e2e` from `TaskManagement.Web` after installing the packages. Both suites create synthetic data, so run them against a development database.
