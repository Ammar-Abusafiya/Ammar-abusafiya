namespace TaskManagement.Api.Models;

public sealed class Lookup
{
    public const int TaskStatusMajorCode = 1;
    public const long InitiatedId = 2;

    public long Id { get; set; }
    public int MajorCode { get; set; }
    public int MinorCode { get; set; }
    public string Name { get; set; } = null!;
}
