using Microsoft.EntityFrameworkCore;
using TaskManagement.Api.Models;
using TaskItem = TaskManagement.Api.Models.Task;

namespace TaskManagement.Api.Data;

public sealed class TaskManagementContext(DbContextOptions<TaskManagementContext> options)
    : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Lookup> Lookups => Set<Lookup>();
    public DbSet<TaskItem> Tasks => Set<TaskItem>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        const string caseInsensitive = "Latin1_General_100_CI_AS_SC";

        modelBuilder.Entity<User>(user =>
        {
            user.Property(x => x.Username).HasMaxLength(100).UseCollation(caseInsensitive);
            user.Property(x => x.Email).HasMaxLength(254).UseCollation(caseInsensitive);
            user.Property(x => x.HashedPassword).HasMaxLength(512);
            user.HasIndex(x => x.Username).IsUnique();
            user.HasIndex(x => x.Email).IsUnique();
        });

        modelBuilder.Entity<Lookup>(lookup =>
        {
            lookup.Property(x => x.Name).HasMaxLength(100);
            lookup.HasIndex(x => new { x.MajorCode, x.MinorCode }).IsUnique();
            lookup.HasData(
                new Lookup { Id = 1, MajorCode = Lookup.TaskStatusMajorCode, MinorCode = 0, Name = "Task Status" },
                new Lookup { Id = Lookup.InitiatedId, MajorCode = Lookup.TaskStatusMajorCode, MinorCode = 1, Name = "Initiated" },
                new Lookup { Id = 3, MajorCode = Lookup.TaskStatusMajorCode, MinorCode = 2, Name = "In Progress" },
                new Lookup { Id = 4, MajorCode = Lookup.TaskStatusMajorCode, MinorCode = 3, Name = "Completed" },
                new Lookup { Id = 5, MajorCode = Lookup.TaskStatusMajorCode, MinorCode = 4, Name = "Cancelled" });
        });

        modelBuilder.Entity<TaskItem>(task =>
        {
            task.ToTable("Tasks", table =>
                table.HasCheckConstraint("CK_Tasks_DateRange", "[FromDate] <= [ToDate]"));
            task.Property(x => x.Title).HasMaxLength(200).UseCollation(caseInsensitive);
            task.Property(x => x.Description).HasMaxLength(4000);
            task.Property(x => x.FromDate).HasConversion(
                date => date, date => DateTime.SpecifyKind(date, DateTimeKind.Utc));
            task.Property(x => x.ToDate).HasConversion(
                date => date, date => DateTime.SpecifyKind(date, DateTimeKind.Utc));
            task.HasOne<User>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
            task.HasOne<Lookup>().WithMany().HasForeignKey(x => x.StatusId).OnDelete(DeleteBehavior.Restrict);
        });
    }
}
