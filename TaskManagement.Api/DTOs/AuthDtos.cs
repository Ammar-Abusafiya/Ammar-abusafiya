using System.ComponentModel.DataAnnotations;

namespace TaskManagement.Api.DTOs;

public sealed record SignupRequest(
    [Required, StringLength(100)] string Username,
    [Required, EmailAddress, StringLength(254)] string Email,
    [Required, StringLength(128, MinimumLength = 8)] string Password);

public sealed record LoginRequest(
    [Required, EmailAddress, StringLength(254)] string Email,
    [Required, StringLength(128)] string Password);

public sealed record UserResponse(long Id, string Username, string Email);

public sealed record LoginResponse(string Token, DateTime ExpiresAtUtc);
