declare module "postmate" {
  interface PostmateOptions {
    container: HTMLElement | null;
    url: string;
    name?: string;
    classListArray?: string[];
  }

  interface ParentAPI {
    frame: HTMLIFrameElement;
    call(method: string, data?: any): void;
    on(event: string, callback: (data: any) => void): void;
    get(key: string): Promise<any>;
    destroy(): void;
  }

  interface PostmateConstructor {
    new (options: PostmateOptions): Promise<ParentAPI>;
    (options: PostmateOptions): Promise<ParentAPI>;
  }

  const Postmate: PostmateConstructor;
  export default Postmate;
  export { ParentAPI, PostmateOptions };
}
