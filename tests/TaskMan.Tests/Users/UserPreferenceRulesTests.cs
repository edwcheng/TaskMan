using TaskMan.Domain.Users;

namespace TaskMan.Tests.Users;

public sealed class UserPreferenceRulesTests
{
    [Theory]
    [InlineData("en")]
    [InlineData("zh-TW")]
    [InlineData("zh-CN")]
    public void Supported_locales_are_accepted(string locale)
    {
        Assert.Null(UserPreferenceRules.ValidateLocale(locale));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    [InlineData("fr")]
    [InlineData("EN")]
    public void Unsupported_locales_are_rejected(string? locale)
    {
        Assert.NotNull(UserPreferenceRules.ValidateLocale(locale));
    }

    [Theory]
    [InlineData("slate")]
    [InlineData("cream")]
    [InlineData("mint")]
    [InlineData("lavender")]
    [InlineData("rose")]
    public void Supported_color_schemes_are_accepted(string colorScheme)
    {
        Assert.Null(UserPreferenceRules.ValidateColorScheme(colorScheme));
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData(null)]
    [InlineData("midnight")]
    [InlineData("Slate")]
    public void Unsupported_color_schemes_are_rejected(string? colorScheme)
    {
        Assert.NotNull(UserPreferenceRules.ValidateColorScheme(colorScheme));
    }
}
