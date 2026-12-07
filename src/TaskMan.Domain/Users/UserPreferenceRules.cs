namespace TaskMan.Domain.Users;

/// <summary>
/// Validates the per-user display preferences (language and color scheme).
/// The allowed values mirror the web app's locales and color schemes; the
/// server remains the authority even though the UI is the only writer.
/// </summary>
public static class UserPreferenceRules
{
    public static readonly IReadOnlyList<string> Locales = ["en", "zh-TW", "zh-CN"];

    public static readonly IReadOnlyList<string> ColorSchemes =
        ["slate", "cream", "mint", "lavender", "rose"];

    public static string? ValidateLocale(string? locale) =>
        string.IsNullOrWhiteSpace(locale)
            ? "Language is required."
            : Locales.Contains(locale)
                ? null
                : $"Language must be one of: {string.Join(", ", Locales)}.";

    public static string? ValidateColorScheme(string? colorScheme) =>
        string.IsNullOrWhiteSpace(colorScheme)
            ? "Color scheme is required."
            : ColorSchemes.Contains(colorScheme)
                ? null
                : $"Color scheme must be one of: {string.Join(", ", ColorSchemes)}.";
}
