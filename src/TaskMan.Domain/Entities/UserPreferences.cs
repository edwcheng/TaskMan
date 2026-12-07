namespace TaskMan.Domain.Entities;

/// <summary>
/// Per-user display preferences, stored as JSONB on the user row. Null means
/// the user has never saved preferences (the web app falls back to its
/// localStorage defaults until the first save).
/// </summary>
public sealed class UserPreferences
{
    public string Locale { get; set; } = string.Empty;

    public string ColorScheme { get; set; } = string.Empty;
}
