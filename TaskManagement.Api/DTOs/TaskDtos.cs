using System.ComponentModel.DataAnnotations;
using TaskItem = TaskManagement.Api.Models.Task;

namespace TaskManagement.Api.DTOs;

public sealed class TaskCriteria
{
    [StringLength(200)]
    public string? Title { get; init; }

    [Range(1, long.MaxValue)]
    public long? StatusId { get; init; }
}

public class AddTaskRequest : IValidatableObject
{
    [Required, StringLength(200)]
    public string Title { get; init; } = null!;

    [StringLength(4000)]
    public string? Description { get; init; }

    [Required]
    public DateTimeOffset? FromDate { get; init; }

    [Required]
    public DateTimeOffset? ToDate { get; init; }

    [Range(1, long.MaxValue)]
    public long? StatusId { get; init; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (FromDate > ToDate)
            yield return new ValidationResult("FromDate must be on or before ToDate.", [nameof(FromDate), nameof(ToDate)]);
    }
}

public sealed class UpdateTaskRequest : AddTaskRequest
{
    [Range(1, long.MaxValue)]
    public long Id { get; init; }
}

public sealed record TaskResponse(long Id, string Title, string? Description,
    DateTime FromDate, DateTime ToDate, long StatusId, long UserId)
{
    public static TaskResponse FromTask(TaskItem task) => new(
        task.Id, task.Title, task.Description, task.FromDate, task.ToDate, task.StatusId, task.UserId);
}
