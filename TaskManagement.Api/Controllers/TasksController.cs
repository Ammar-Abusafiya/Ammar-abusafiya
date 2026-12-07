using System.Globalization;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskManagement.Api.Data;
using TaskManagement.Api.DTOs;
using TaskManagement.Api.Models;
using TaskManagement.Api.Services;
using TaskItem = TaskManagement.Api.Models.Task;

namespace TaskManagement.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/tasks")]
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
public sealed class TasksController(TaskManagementContext database) : ControllerBase
{
    private long UserId => long.Parse(User.FindFirst(JwtTokenService.UserIdClaim)!.Value, CultureInfo.InvariantCulture);

    [HttpGet("GetByCriteria")]
    public async Task<ActionResult<List<TaskResponse>>> GetByCriteria(
        [FromQuery] TaskCriteria criteria, CancellationToken cancellationToken)
    {
        var userId = UserId;
        var query = database.Tasks.AsNoTracking().Where(task => task.UserId == userId);
        if (!string.IsNullOrWhiteSpace(criteria.Title))
        {
            var title = criteria.Title.Trim();
            query = query.Where(task => task.Title.Contains(title));
        }
        if (criteria.StatusId is long statusId)
            query = query.Where(task => task.StatusId == statusId);

        return await query.OrderByDescending(task => task.Id)
            .Select(task => new TaskResponse(task.Id, task.Title, task.Description,
                task.FromDate, task.ToDate, task.StatusId, task.UserId))
            .ToListAsync(cancellationToken);
    }

    [HttpGet("GetById/{id:long}")]
    [ProducesResponseType<TaskResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TaskResponse>> GetById(long id, CancellationToken cancellationToken)
    {
        var task = await database.Tasks.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (task is null)
            return TaskNotFound();
        if (task.UserId != UserId)
            return TaskNotOwned();

        return Ok(TaskResponse.FromTask(task));
    }

    [HttpPost("Add")]
    [ProducesResponseType<TaskResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<TaskResponse>> Add(AddTaskRequest request, CancellationToken cancellationToken)
    {
        var statusId = request.StatusId ?? Lookup.InitiatedId;
        if (!await IsTaskStatusAsync(statusId, cancellationToken))
            return InvalidStatus();

        var task = new TaskItem { UserId = UserId };
        SetTaskFields(task, request, statusId);
        database.Tasks.Add(task);
        await database.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(GetById), new { id = task.Id }, TaskResponse.FromTask(task));
    }

    [HttpPut("Update")]
    [ProducesResponseType<TaskResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<TaskResponse>> Update(UpdateTaskRequest request, CancellationToken cancellationToken)
    {
        var task = await database.Tasks.FindAsync([request.Id], cancellationToken);
        if (task is null)
            return TaskNotFound();
        if (task.UserId != UserId)
            return TaskNotOwned();

        var statusId = request.StatusId ?? task.StatusId;
        if (!await IsTaskStatusAsync(statusId, cancellationToken))
            return InvalidStatus();

        SetTaskFields(task, request, statusId);
        try
        {
            await database.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            return TaskNotFound();
        }

        return Ok(TaskResponse.FromTask(task));
    }

    [HttpDelete("Delete/{id:long}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(long id, CancellationToken cancellationToken)
    {
        var task = await database.Tasks.FindAsync([id], cancellationToken);
        if (task is null)
            return TaskNotFound();
        if (task.UserId != UserId)
            return TaskNotOwned();

        database.Tasks.Remove(task);
        try
        {
            await database.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            return TaskNotFound();
        }

        return NoContent();
    }

    private Task<bool> IsTaskStatusAsync(long id, CancellationToken cancellationToken) =>
        database.Lookups.AnyAsync(lookup => lookup.Id == id && lookup.MajorCode == Lookup.TaskStatusMajorCode
            && lookup.MinorCode >= 1 && lookup.MinorCode <= 4, cancellationToken);

    private ActionResult InvalidStatus()
    {
        ModelState.AddModelError("StatusId", "Choose a task status from 2 through 5.");
        return ValidationProblem(ModelState);
    }

    private ObjectResult TaskNotFound() =>
        Problem(statusCode: StatusCodes.Status404NotFound, title: "Task was not found.");

    private ObjectResult TaskNotOwned() =>
        Problem(statusCode: StatusCodes.Status400BadRequest, title: "This task belongs to another user.");

    private static void SetTaskFields(TaskItem task, AddTaskRequest request, long statusId)
    {
        task.Title = request.Title.Trim();
        task.Description = request.Description;
        task.FromDate = request.FromDate!.Value.UtcDateTime;
        task.ToDate = request.ToDate!.Value.UtcDateTime;
        task.StatusId = statusId;
    }
}
