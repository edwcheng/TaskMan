using System.Net;
using System.Net.Http.Json;
using TaskMan.Tests.Infrastructure;
using TaskMan.Tests.Support;

namespace TaskMan.Tests.Http;

[Collection(ApiCollection.Name)]
public sealed class ApiErrorContractTests(ApiFixture fixture)
{
    [Fact]
    public async Task Unmatched_api_routes_return_404_problem_json()
    {
        using var client = ApiTestClient.Create(fixture.Factory);

        var response = await client.GetAsync("/api/does-not-exist");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.StartsWith(
            "application/problem+json",
            response.Content.Headers.ContentType?.ToString());

        var problem = await response.Content.ReadFromJsonAsync<ProblemDetailsPayload>();
        Assert.NotNull(problem);
        Assert.Equal(404, problem!.Status);
        Assert.Equal("Not Found", problem.Title);
    }

    [Fact]
    public async Task Unmatched_post_api_routes_return_404_problem_json()
    {
        using var client = ApiTestClient.Create(fixture.Factory);

        var response = await client.PostAsJsonAsync("/api/does-not-exist", new { value = 1 });

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.StartsWith(
            "application/problem+json",
            response.Content.Headers.ContentType?.ToString());
    }

    [Fact]
    public async Task Matched_routes_keep_their_own_problem_details()
    {
        using var client = await ApiTestClient.AdminClientAsync(fixture.Factory);

        var response = await client.GetAsync($"/api/tasks/{Guid.NewGuid()}");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.StartsWith(
            "application/problem+json",
            response.Content.Headers.ContentType?.ToString());

        var problem = await response.Content.ReadFromJsonAsync<ProblemDetailsPayload>();
        Assert.NotNull(problem);
        Assert.Equal(404, problem!.Status);
        Assert.Equal("Task not found", problem.Title);
    }
}

internal sealed record ProblemDetailsPayload(
    int Status,
    string? Title,
    string? Detail);