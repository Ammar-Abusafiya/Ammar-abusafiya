using System.Globalization;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.IdentityModel.Tokens;
using TaskManagement.Api.DTOs;
using TaskManagement.Api.Models;

namespace TaskManagement.Api.Services;

public sealed class JwtTokenService(IConfiguration configuration, IWebHostEnvironment environment)
{
    public const string UserIdClaim = "UserId";
    private const string Algorithm = SecurityAlgorithms.HmacSha256;
    private readonly string _issuer = configuration["Jwt:Issuer"] ?? "TaskManagement.Api";
    private readonly string _audience = configuration["Jwt:Audience"] ?? "TaskManagement.Client";
    private readonly SymmetricSecurityKey _key = CreateKey(configuration["Jwt:Key"], environment.IsDevelopment());

    public TokenValidationParameters ValidationParameters => new()
    {
        ValidateIssuer = true,
        ValidIssuer = _issuer,
        ValidateAudience = true,
        ValidAudience = _audience,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = _key,
        ValidAlgorithms = [Algorithm],
        NameClaimType = "Username",
        ClockSkew = TimeSpan.FromSeconds(30)
    };

    public LoginResponse CreateToken(User user)
    {
        var expiresAt = DateTime.UtcNow.AddHours(1);
        Claim[] claims =
        [
            new(UserIdClaim, user.Id.ToString(CultureInfo.InvariantCulture)),
            new("Username", user.Username),
            new("Email", user.Email)
        ];

        var token = new JwtSecurityToken(_issuer, _audience, claims,
            expires: expiresAt, signingCredentials: new SigningCredentials(_key, Algorithm));
        return new LoginResponse(new JwtSecurityTokenHandler().WriteToken(token), expiresAt);
    }

    private static SymmetricSecurityKey CreateKey(string? configuredKey, bool development)
    {
        if (string.IsNullOrWhiteSpace(configuredKey) && development)
            return new SymmetricSecurityKey(RandomNumberGenerator.GetBytes(32));

        if (string.IsNullOrWhiteSpace(configuredKey) || Encoding.UTF8.GetByteCount(configuredKey) < 32)
            throw new InvalidOperationException("Configure Jwt:Key with a random secret of at least 32 UTF-8 bytes.");

        return new SymmetricSecurityKey(Encoding.UTF8.GetBytes(configuredKey));
    }
}
