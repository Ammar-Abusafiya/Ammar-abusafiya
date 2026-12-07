using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using TaskManagement.Api.Data;
using TaskManagement.Api.DTOs;
using TaskManagement.Api.Models;
using TaskManagement.Api.Services;

namespace TaskManagement.Api.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(
    TaskManagementContext database,
    IPasswordHasher<User> passwordHasher,
    JwtTokenService tokens) : ControllerBase
{
    [HttpPost("Signup")]
    [ProducesResponseType<UserResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<UserResponse>> Signup(SignupRequest request, CancellationToken cancellationToken)
    {
        var user = new User { Username = request.Username.Trim(), Email = request.Email.Trim() };

        if (await database.Users.AnyAsync(x => x.Email == user.Email, cancellationToken))
            return Problem(statusCode: StatusCodes.Status409Conflict, title: "Email is already registered.");

        if (await database.Users.AnyAsync(x => x.Username == user.Username, cancellationToken))
            return Problem(statusCode: StatusCodes.Status409Conflict, title: "Username is already taken.");

        user.HashedPassword = passwordHasher.HashPassword(user, request.Password);
        database.Users.Add(user);

        try
        {
            await database.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (exception.InnerException is SqlException { Number: 2601 or 2627 })
        {
            return Problem(statusCode: StatusCodes.Status409Conflict, title: "Email or username is already registered.");
        }

        return StatusCode(StatusCodes.Status201Created, new UserResponse(user.Id, user.Username, user.Email));
    }

    [HttpPost("Login")]
    [ProducesResponseType<LoginResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<LoginResponse>> Login(LoginRequest request, CancellationToken cancellationToken)
    {
        var email = request.Email.Trim();
        var user = await database.Users.AsNoTracking().SingleOrDefaultAsync(x => x.Email == email, cancellationToken);
        if (user is null ||
            passwordHasher.VerifyHashedPassword(user, user.HashedPassword, request.Password) == PasswordVerificationResult.Failed)
        {
            return Problem(statusCode: StatusCodes.Status401Unauthorized, title: "Invalid email or password.");
        }

        return Ok(tokens.CreateToken(user));
    }
}
