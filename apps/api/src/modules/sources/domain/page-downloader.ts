/** Downloads public web pages, never reaching the internal network. */
export abstract class PageDownloader {
  /**
   * Saves the HTML of the page in a temporary file and returns its path.
   *
   * @throws SourceRejectedError
   */
  abstract download(url: string): Promise<string>;
}
